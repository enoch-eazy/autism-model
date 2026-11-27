"""Train, evaluate and export the autism facial-image classifier.

Reproduces the best-performing model from ``notebooks/autism_detection.ipynb``:
an ImageNet-pretrained EfficientNetB0 (frozen) with a small dense head, trained
on the Kaggle "Autism Image Data" set with an 80/10/10 split (seed 42).

Because the EfficientNetB0 base is frozen and no augmentation is used, the
base network's output for each image never changes during training. We
therefore run the base once, cache its features, and train only the head on
those features. This is mathematically equivalent to the notebook's
``model.fit`` on the full network (frozen BatchNorm layers run in inference
mode either way) but takes minutes on a CPU instead of hours.

Outputs (all paths relative to ``--output-dir``, default ``artifacts/``):

* ``autism_efficientnetb0.keras`` - full Keras model (base + trained head)
* ``saved_model/``               - TensorFlow SavedModel (used for web export)
* ``metrics.json``               - test-set metrics and training history

Plots are written to ``reports/`` and, with ``--export-web``, a TensorFlow.js
graph model is written to ``web/public/model/`` for the browser app.

Usage::

    python src/train.py --download            # fetch dataset via Kaggle API
    python src/train.py --data-dir path/to/AutismDataset/consolidated
    python src/train.py --data-dir ... --export-web
"""

from __future__ import annotations

import argparse
import json
import os
import random
import shutil
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
KAGGLE_DATASET = "sha0401/autismdataset"
IMAGE_SIZE = (224, 224)
BATCH_SIZE = 32
SPLIT_RATIO = (0.8, 0.1, 0.1)


def parse_args() -> argparse.Namespace:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--data-dir", type=Path, help="Folder containing one sub-folder per class (Autistic/, Non_Autistic/).")
    p.add_argument("--download", action="store_true", help=f"Download '{KAGGLE_DATASET}' with the Kaggle API (needs ~/.kaggle/kaggle.json).")
    p.add_argument("--download-dir", type=Path, default=ROOT / "data", help="Where --download stores the dataset (default: data/).")
    p.add_argument("--output-dir", type=Path, default=ROOT / "artifacts")
    p.add_argument("--reports-dir", type=Path, default=ROOT / "reports")
    p.add_argument("--epochs", type=int, default=10)
    p.add_argument("--seed", type=int, default=42)
    p.add_argument("--export-web", action="store_true", help="Convert the trained model to TensorFlow.js in web/public/model/.")
    p.add_argument("--web-model-dir", type=Path, default=ROOT / "web" / "public" / "model")
    return p.parse_args()


def set_seed(seed: int) -> None:
    import tensorflow as tf

    os.environ["PYTHONHASHSEED"] = str(seed)
    random.seed(seed)
    np.random.seed(seed)
    tf.random.set_seed(seed)


def download_dataset(dest: Path) -> Path:
    """Download and unzip the Kaggle dataset; return the 'consolidated' folder."""
    try:  # Use the OS certificate store (helps behind antivirus / corporate TLS inspection).
        import truststore

        truststore.inject_into_ssl()
    except ImportError:
        pass
    from kaggle.api.kaggle_api_extended import KaggleApi

    api = KaggleApi()
    api.authenticate()
    dest.mkdir(parents=True, exist_ok=True)
    print(f"Downloading {KAGGLE_DATASET} to {dest} ...")
    api.dataset_download_files(KAGGLE_DATASET, path=str(dest), unzip=True, quiet=False)
    return find_consolidated(dest)


def find_consolidated(root: Path) -> Path:
    for candidate in [root, *root.rglob("consolidated")]:
        if (candidate / "Autistic").is_dir() and (candidate / "Non_Autistic").is_dir():
            return candidate
    raise FileNotFoundError(f"No folder with Autistic/ and Non_Autistic/ sub-folders found under {root}")


def split_dataset(source: Path, dest: Path, seed: int) -> Path:
    """80/10/10 split, identical to the notebook (split-folders, seed 42)."""
    import splitfolders

    if dest.exists():
        shutil.rmtree(dest)
    splitfolders.ratio(str(source), output=str(dest), seed=seed, ratio=SPLIT_RATIO)
    return dest


def load_split(split_dir: Path, name: str):
    import tensorflow as tf

    return tf.keras.utils.image_dataset_from_directory(
        split_dir / name,
        batch_size=BATCH_SIZE,
        image_size=IMAGE_SIZE,
        label_mode="categorical",
        shuffle=False,
    )


def build_base():
    import tensorflow as tf

    base = tf.keras.applications.EfficientNetB0(weights="imagenet", include_top=False, input_shape=(*IMAGE_SIZE, 3))
    base.trainable = False
    return base


def build_head(num_classes: int, feature_shape):
    """GlobalAveragePooling2D -> Dense(128, relu) -> Dense(num_classes, softmax), as in the notebook."""
    import tensorflow as tf

    return tf.keras.Sequential(
        [
            tf.keras.layers.InputLayer(input_shape=feature_shape),
            tf.keras.layers.GlobalAveragePooling2D(),
            tf.keras.layers.Dense(128, activation="relu"),
            tf.keras.layers.Dense(num_classes, activation="softmax"),
        ],
        name="head",
    )


def extract_features(base, dataset):
    feats, labels = [], []
    for images, y in dataset:
        feats.append(base(images, training=False).numpy())
        labels.append(y.numpy())
    return np.concatenate(feats), np.concatenate(labels)


def evaluate(probs: np.ndarray, y_true_onehot: np.ndarray, class_names: list[str]) -> dict:
    y_true = y_true_onehot.argmax(1)
    y_pred = probs.argmax(1)
    pos = class_names.index("Autistic")
    tp = int(((y_pred == pos) & (y_true == pos)).sum())
    tn = int(((y_pred != pos) & (y_true != pos)).sum())
    fp = int(((y_pred == pos) & (y_true != pos)).sum())
    fn = int(((y_pred != pos) & (y_true == pos)).sum())
    precision = tp / (tp + fp) if tp + fp else 0.0
    recall = tp / (tp + fn) if tp + fn else 0.0
    specificity = tn / (tn + fp) if tn + fp else 0.0
    f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0

    # ROC AUC via the rank-sum (Mann-Whitney U) formulation.
    scores = probs[:, pos]
    is_pos = y_true == pos
    order = scores.argsort()
    ranks = np.empty_like(order, dtype=float)
    ranks[order] = np.arange(1, len(scores) + 1)
    n_pos, n_neg = is_pos.sum(), (~is_pos).sum()
    auc = (ranks[is_pos].sum() - n_pos * (n_pos + 1) / 2) / (n_pos * n_neg) if n_pos and n_neg else float("nan")

    return {
        "n_samples": int(len(y_true)),
        "accuracy": float((y_pred == y_true).mean()),
        "precision_autistic": precision,
        "recall_autistic": recall,
        "specificity": specificity,
        "f1_autistic": f1,
        "roc_auc": float(auc),
        "confusion_matrix": {"labels": class_names, "rows_true_cols_pred": confusion(y_true, y_pred, len(class_names))},
    }


def confusion(y_true, y_pred, k):
    m = np.zeros((k, k), dtype=int)
    for t, p in zip(y_true, y_pred):
        m[t, p] += 1
    return m.tolist()


def save_plots(history: dict, metrics: dict, class_names: list[str], reports_dir: Path) -> None:
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    reports_dir.mkdir(parents=True, exist_ok=True)
    epochs = range(1, len(history["accuracy"]) + 1)

    fig, axes = plt.subplots(1, 2, figsize=(11, 4))
    axes[0].plot(epochs, history["accuracy"], marker="o", label="Training")
    axes[0].plot(epochs, history["val_accuracy"], marker="o", label="Validation")
    axes[0].set(title="Accuracy", xlabel="Epoch", ylabel="Accuracy")
    axes[1].plot(epochs, history["loss"], marker="o", label="Training")
    axes[1].plot(epochs, history["val_loss"], marker="o", label="Validation")
    axes[1].set(title="Loss", xlabel="Epoch", ylabel="Categorical cross-entropy")
    for ax in axes:
        ax.grid(alpha=0.3)
        ax.legend()
    fig.suptitle("EfficientNetB0 transfer learning")
    fig.tight_layout()
    fig.savefig(reports_dir / "training_curves.png", dpi=120)
    plt.close(fig)

    cm = np.array(metrics["test"]["confusion_matrix"]["rows_true_cols_pred"])
    fig, ax = plt.subplots(figsize=(4.6, 4))
    ax.imshow(cm, cmap="Blues")
    ax.set_xticks(range(len(class_names)), class_names)
    ax.set_yticks(range(len(class_names)), class_names)
    ax.set(xlabel="Predicted", ylabel="True", title=f"Test set confusion matrix (n={cm.sum()})")
    for i in range(cm.shape[0]):
        for j in range(cm.shape[1]):
            ax.text(j, i, cm[i, j], ha="center", va="center", color="white" if cm[i, j] > cm.max() / 2 else "black", fontsize=14)
    fig.tight_layout()
    fig.savefig(reports_dir / "confusion_matrix.png", dpi=120)
    plt.close(fig)


def export_web(saved_model_dir: Path, web_model_dir: Path, metadata: dict) -> None:
    """Convert the SavedModel to a float16-quantised TensorFlow.js graph model."""
    if web_model_dir.exists():
        shutil.rmtree(web_model_dir)
    web_model_dir.mkdir(parents=True)
    # tensorflowjs imports tensorflow_decision_forests and jax unconditionally,
    # but only needs them for decision-forest / JAX models (and TF-DF has no
    # Windows wheels). Stub modules let the converter run everywhere.
    runner = (
        "import sys, types\n"
        "def stub(name, **attrs):\n"
        "    m = types.ModuleType(name); m.__dict__.update(attrs); sys.modules.setdefault(name, m); return m\n"
        "try:\n    import tensorflow_decision_forests\nexcept ImportError:\n    stub('tensorflow_decision_forests')\n"
        "try:\n    import jax.experimental.jax2tf\nexcept ImportError:\n"
        "    j2t = stub('jax.experimental.jax2tf'); stub('jax.experimental', jax2tf=j2t); stub('jax')\n"
        "from tensorflowjs.converters.converter import pip_main\npip_main()\n"
    )
    cmd = [
        sys.executable, "-c", runner,
        "--input_format=tf_saved_model",
        "--output_format=tfjs_graph_model",
        "--signature_name=serving_default",
        "--saved_model_tags=serve",
        "--quantize_float16=*",
        str(saved_model_dir), str(web_model_dir),
    ]
    print("Running:", " ".join(cmd))
    subprocess.run(cmd, check=True)

    # Some antivirus / network filters block downloads of "*.bin" files, which
    # breaks model loading. Rename the weight shards and update the manifest.
    manifest_path = web_model_dir / "model.json"
    manifest = json.loads(manifest_path.read_text())
    for group in manifest["weightsManifest"]:
        renamed = []
        for shard in group["paths"]:
            new = shard[: -len(".bin")] + ".weights" if shard.endswith(".bin") else shard
            (web_model_dir / shard).rename(web_model_dir / new)
            renamed.append(new)
        group["paths"] = renamed
    manifest_path.write_text(json.dumps(manifest, separators=(",", ":")))

    (web_model_dir / "metadata.json").write_text(json.dumps(metadata, indent=2))
    print(f"TensorFlow.js model written to {web_model_dir}")


def main() -> None:
    args = parse_args()

    import tensorflow as tf

    set_seed(args.seed)

    if args.download:
        data_dir = download_dataset(args.download_dir)
    elif args.data_dir:
        data_dir = find_consolidated(args.data_dir)
    else:
        sys.exit("Provide --data-dir or --download.")
    print(f"Using images from {data_dir}")

    split_dir = split_dataset(data_dir, args.output_dir / "split", args.seed)
    train_ds, val_ds, test_ds = (load_split(split_dir, s) for s in ("train", "val", "test"))
    class_names = train_ds.class_names
    print("Classes:", class_names)

    base = build_base()
    print("Extracting EfficientNetB0 features (one pass over each split) ...")
    x_train, y_train = extract_features(base, train_ds)
    x_val, y_val = extract_features(base, val_ds)
    x_test, y_test = extract_features(base, test_ds)

    head = build_head(len(class_names), x_train.shape[1:])
    head.compile(optimizer="adam", loss="categorical_crossentropy", metrics=["accuracy"])
    best = tf.keras.callbacks.ModelCheckpoint(
        str(args.output_dir / "best_head.weights.h5"), monitor="val_accuracy", save_best_only=True, save_weights_only=True
    )
    history = head.fit(
        x_train, y_train,
        validation_data=(x_val, y_val),
        epochs=args.epochs,
        batch_size=BATCH_SIZE,
        shuffle=True,
        callbacks=[best],
        verbose=2,
    )
    head.load_weights(str(args.output_dir / "best_head.weights.h5"))
    best_epoch = int(np.argmax(history.history["val_accuracy"])) + 1
    print(f"Restored weights from epoch {best_epoch} (best validation accuracy)")

    # Assemble base + head into one end-to-end model that takes raw RGB pixels (0-255).
    inputs = tf.keras.Input(shape=(*IMAGE_SIZE, 3), name="image")
    outputs = head(base(inputs, training=False))
    model = tf.keras.Model(inputs, outputs, name="autism_efficientnetb0")

    test_probs = model.predict(test_ds, verbose=0)
    test_metrics = evaluate(test_probs, y_test, class_names)
    val_metrics = evaluate(head.predict(x_val, verbose=0), y_val, class_names)
    print(json.dumps({"test": test_metrics}, indent=2))

    args.output_dir.mkdir(parents=True, exist_ok=True)
    model.save(args.output_dir / "autism_efficientnetb0.keras")
    saved_model_dir = args.output_dir / "saved_model"
    if saved_model_dir.exists():
        shutil.rmtree(saved_model_dir)
    tf.saved_model.save(model, str(saved_model_dir))

    # Reference predictions for a few test images, used to check the web export.
    test_files = [str(Path(p).relative_to(split_dir / "test")).replace("\\", "/") for p in test_ds.file_paths]
    reference = {f: test_probs[i].round(5).tolist() for i, f in enumerate(test_files) if i % 37 == 0}

    metrics = {
        "model": "EfficientNetB0 (ImageNet, frozen) + GAP + Dense(128, relu) + Dense(2, softmax)",
        "dataset": f"kaggle:{KAGGLE_DATASET} (consolidated)",
        "class_names": class_names,
        "image_size": list(IMAGE_SIZE),
        "split": {"train": int(len(y_train)), "val": int(len(y_val)), "test": int(len(y_test)), "seed": args.seed},
        "epochs": args.epochs,
        "best_epoch": best_epoch,
        "history": {k: [float(v) for v in vals] for k, vals in history.history.items()},
        "validation": val_metrics,
        "test": test_metrics,
        "tensorflow_version": tf.__version__,
        "trained_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "reference_predictions": reference,
    }
    (args.output_dir / "metrics.json").write_text(json.dumps(metrics, indent=2))
    args.reports_dir.mkdir(parents=True, exist_ok=True)
    (args.reports_dir / "metrics.json").write_text(json.dumps({k: v for k, v in metrics.items() if k != "reference_predictions"}, indent=2))
    save_plots(metrics["history"], metrics, class_names, args.reports_dir)

    if args.export_web:
        export_web(
            saved_model_dir,
            args.web_model_dir,
            {
                "class_names": class_names,
                "image_size": list(IMAGE_SIZE),
                "input_range": [0, 255],
                "architecture": metrics["model"],
                "test_metrics": test_metrics,
                "split": metrics["split"],
                "trained_at": metrics["trained_at"],
            },
        )


if __name__ == "__main__":
    main()
