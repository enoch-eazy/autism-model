# Autism Facial Image Classifier

A deep-learning research project that compares four convolutional neural networks for classifying facial
images as *Autistic* or *Non-autistic*, and ships the best one (EfficientNetB0 transfer learning) as a
privacy-friendly web app that runs entirely in the browser.

**Live demo: [autism-model.vercel.app](https://autism-model.vercel.app)**

> [!IMPORTANT]
> **This is an academic research project, not a diagnostic or screening tool.** Autism is diagnosed by
> qualified clinicians through behavioural and developmental assessment. A photograph cannot diagnose
> autism. The model only reports how much an image resembles one of two groups of photos in its training
> data, and it can be wrong. Do not use its output to make decisions about anyone.

---

## Contents

- [Results](#results)
- [How it works](#how-it-works)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
- [Training the model](#training-the-model)
- [Running the web app](#running-the-web-app)
- [Deployment](#deployment)
- [Limitations and ethical considerations](#limitations-and-ethical-considerations)
- [Acknowledgements](#acknowledgements)

## Results

### Model comparison (from the research notebook)

All four models were trained for 10 epochs on the same 80/10/10 split of 2,940 images
(see [`notebooks/autism_detection.ipynb`](notebooks/autism_detection.ipynb)).

| Model | Approach | Train acc. (epoch 10) | Val. acc. (epoch 10) | Best val. acc. |
|---|---|---:|---:|---:|
| Custom CNN | 3 conv blocks, trained from scratch | 97.9% | 70.8% | 72.1% |
| MobileNetV2 | ImageNet weights, frozen + dense head | 82.8% | 71.4% | 71.8% |
| **EfficientNetB0** | ImageNet weights, frozen + dense head | 94.6% | **85.4%** | **85.4%** |
| ResNet50 | ImageNet weights, frozen + dense head | 93.1% | 81.0% | 82.7% |

The custom CNN overfits heavily (98% train vs 71% validation). The pre-trained EfficientNetB0
generalises best, so it was selected for deployment.

### Deployed model: held-out test set

The selected model was retrained with [`src/train.py`](src/train.py), which reproduces the notebook's
EfficientNetB0 setup, keeps the epoch with the best validation accuracy (epoch 9), and evaluates on **all
294 test images**. The notebook only spot-checked 10 random images.

| Metric | Value |
|---|---:|
| Accuracy | **84.4%** |
| ROC AUC | 0.913 |
| Sensitivity (recall, Autistic) | 82.3% |
| Specificity | 86.4% |
| Precision (Autistic) | 85.8% |
| F1 score (Autistic) | 84.0% |

|  | Predicted Autistic | Predicted Non-autistic |
|---|---:|---:|
| **Actually Autistic** | 121 | 26 |
| **Actually Non-autistic** | 20 | 127 |

<p>
  <img src="reports/training_curves.png" alt="Training and validation accuracy and loss per epoch" width="640">
  <img src="reports/confusion_matrix.png" alt="Test set confusion matrix" width="300">
</p>

Full numbers, including per-epoch history, are in [`reports/metrics.json`](reports/metrics.json).
The browser version (float16 weights) was checked against the Keras model on all 294 test images and gets
the same 84.4% accuracy.

## How it works

```
photo ──► resize to 224×224 ──► EfficientNetB0 (ImageNet, frozen) ──► global average pooling
                                                                             │
          scores for [Autistic, Non_Autistic] ◄── softmax ◄── Dense(2) ◄── Dense(128, ReLU)
```

- **Transfer learning.** EfficientNetB0 pre-trained on ImageNet extracts general visual features. Only
  the small dense head (about 164k parameters) is trained on the autism dataset.
- **Fast, equivalent training.** Because the base network is frozen and no augmentation is used, its
  output for each image never changes. `train.py` computes those features once and trains the head on
  them. This gives the same result as the notebook's end-to-end `model.fit`, but takes minutes on a CPU
  instead of hours.
- **In-browser inference.** The trained model is converted to a
  [TensorFlow.js](https://www.tensorflow.org/js) graph model with float16 weights (about 8 MB). Photos are
  processed on the visitor's device and are never uploaded anywhere. The browser's preprocessing matches
  training: bilinear resize to 224×224 without cropping, with raw 0–255 pixel values (EfficientNet
  normalises internally).

## Project structure

```
autism-model/
├── notebooks/
│   └── autism_detection.ipynb   # Original experiment: CNN vs MobileNetV2 vs EfficientNetB0 vs ResNet50
├── src/
│   └── train.py                 # Reproducible training, evaluation and TF.js export of the chosen model
├── reports/
│   ├── metrics.json             # Test/validation metrics and training history
│   ├── training_curves.png
│   └── confusion_matrix.png
├── web/                         # "AutismLens" React + Vite web app (deployed to Vercel)
│   ├── index.html
│   ├── src/
│   │   ├── App.jsx
│   │   ├── components/          # Hero + Classifier, HowItWorks, ModelInfo, Comparison, plus motion helpers
│   │   ├── lib/classifier.js    # Loads the model and runs inference with TensorFlow.js
│   │   ├── lib/motion.js        # Scroll, in-view and count-up hooks (no animation library)
│   │   └── styles.css
│   ├── public/model/            # TF.js model (model.json + weight shards + metadata.json)
│   ├── vite.config.js
│   └── vercel.json              # Build settings, security headers and caching
├── requirements.txt
└── README.md
```

The dataset (`data/`) and full-size training outputs (`artifacts/`) are created locally and are not
committed. See `.gitignore`.

## Getting started

### Prerequisites

- **Python 3.9 – 3.11.** TensorFlow 2.15 does not support Python 3.12+. If you have a newer Python,
  [`uv`](https://docs.astral.sh/uv/) can install 3.11 for you (shown below).
- A free [Kaggle](https://www.kaggle.com) account (to download the dataset).
- About 3 GB of free disk space for TensorFlow and the dataset.

### Install

```bash
git clone https://github.com/enoch-eazy/autism-model.git
cd autism-model

# Create a Python 3.11 virtual environment
python -m venv .venv            # or: uv venv --python 3.11 .venv
# Windows:      .venv\Scripts\activate
# macOS/Linux:  source .venv/bin/activate

pip install -r requirements.txt
```

### Kaggle API token

1. On Kaggle, go to **Settings → API → Create New Token**.
2. Save the token where the Kaggle client looks for it, **outside this repository**:
   - Classic `kaggle.json` (with `username` and `key`): `~/.kaggle/kaggle.json`
     (Windows: `C:\Users\<you>\.kaggle\kaggle.json`)
   - New-style token (starts with `KGAT_`): save the token text alone in `~/.kaggle/access_token`, or set the
     `KAGGLE_API_TOKEN` environment variable.

Never commit your token. `kaggle.json`, `access_token` and `.kaggle/` are already in `.gitignore`.

## Training the model

```bash
# Download the dataset (≈120 MB into data/) and train
python src/train.py --download

# Or use a copy you already downloaded and extracted
python src/train.py --data-dir path/to/AutismDataset/consolidated

# Also export the model for the web app (writes web/public/model/)
python src/train.py --download --export-web
```

| Option | Default | Description |
|---|---|---|
| `--data-dir` | – | Folder with `Autistic/` and `Non_Autistic/` sub-folders (or any parent of one) |
| `--download` | off | Download [`sha0401/autismdataset`](https://www.kaggle.com/datasets/sha0401/autismdataset) via the Kaggle API |
| `--epochs` | 10 | Training epochs for the dense head |
| `--seed` | 42 | Seed for the train/val/test split and training |
| `--output-dir` | `artifacts/` | Where the Keras model, SavedModel and split are written |
| `--export-web` | off | Convert to TensorFlow.js in `web/public/model/` |

Training takes a few minutes on a laptop CPU. Most of that time is the single feature-extraction pass;
training the head takes seconds. Outputs:

- `artifacts/autism_efficientnetb0.keras`: full Keras model (load with `tf.keras.models.load_model`)
- `artifacts/saved_model/`: TensorFlow SavedModel
- `reports/metrics.json`, `reports/*.png`: metrics and plots

<details>
<summary><b>Web export dependencies</b></summary>

`--export-web` needs the TensorFlow.js converter. Install it without its optional dependencies, because
`tensorflow-decision-forests` has no Windows builds:

```bash
pip install --no-deps tensorflowjs==4.17.0
pip install tensorflow-hub packaging six "setuptools<81"
```

`train.py` stubs out the converter's unused `tensorflow_decision_forests` and `jax` imports, and renames
weight shards from `.bin` to `.weights` because some antivirus and network filters block `.bin`
downloads.
</details>

### Using the trained model in Python

```python
import numpy as np
import tensorflow as tf

model = tf.keras.models.load_model("artifacts/autism_efficientnetb0.keras")
img = tf.keras.utils.load_img("photo.jpg", target_size=(224, 224))
x = np.expand_dims(tf.keras.utils.img_to_array(img), 0)   # raw 0–255 values, no extra scaling
autistic, non_autistic = model.predict(x)[0]
```

### Running the original notebook

```bash
jupyter lab notebooks/autism_detection.ipynb
```

Change the dataset path in the second cell to your local `AutismDataset/consolidated` folder.

## Running the web app

The app is built with React and [Vite](https://vite.dev). It needs Node.js 20 or newer.

```bash
cd web
npm install
npm run dev        # development server at http://localhost:5173
npm run build      # production build in web/dist/
npm run preview    # serve the production build at http://localhost:4173
```

TensorFlow.js is bundled from npm (the modular `tfjs-core`, `tfjs-converter` and WebGL/CPU backends) and
loaded lazily in its own chunk, so the page renders before the model library downloads.

## Deployment

The `web/` folder is deployed to [Vercel](https://vercel.com), which runs `npm run build` and serves `dist/`:

```bash
cd web
npx vercel@latest deploy --prod
```

`web/vercel.json` sets the build settings, a Content Security Policy and other security headers, and caches
the model files and hashed assets. After retraining, run `python src/train.py ... --export-web` and redeploy.

To redeploy automatically on every push, connect the GitHub repository in the Vercel dashboard
(**Project → Settings → Git**) and set the **Root Directory** to `web`.

## Limitations and ethical considerations

- **Not a medical device.** The model has not been clinically validated and must not be used for
  diagnosis, screening or any decision about a person.
- **Dataset bias.** The images were collected from the internet. Ages, ethnicities, lighting, image quality
  and how the labels were assigned are not controlled. The model may be detecting these differences
  rather than anything related to autism. High accuracy on a test set from the same source says little
  about real-world performance.
- **Scores are not probabilities of autism.** The softmax output shows similarity to the training groups,
  not the chance that a person is autistic.
- **Children's images.** The dataset contains photographs of children. Handle the data respectfully, follow
  the dataset's terms, and do not publish identifiable images.
- **Privacy.** The web app runs inference locally in the browser. Uploaded photos are never sent to a
  server.

## Acknowledgements

- Dataset: [AutismDataset](https://www.kaggle.com/datasets/sha0401/autismdataset) on Kaggle (2,940 facial
  images, `consolidated` split). Please check the dataset page for its licence and terms of use.
- [TensorFlow / Keras](https://www.tensorflow.org) and [TensorFlow.js](https://www.tensorflow.org/js).
- EfficientNet: Tan & Le, *EfficientNet: Rethinking Model Scaling for Convolutional Neural Networks*, ICML 2019.
