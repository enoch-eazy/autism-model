/* Autism facial image classifier: browser inference with TensorFlow.js.
 *
 * Preprocessing matches training (tf.keras.utils.image_dataset_from_directory):
 * decode to RGB, bilinear resize to 224x224 without cropping (half-pixel
 * centres, no antialias), keep raw 0-255 float values. EfficientNetB0 does its
 * own rescaling/normalisation inside the model.
 */
(() => {
  "use strict";

  const MODEL_URL = "model/model.json";
  const META_URL = "model/metadata.json";
  const DISPLAY = { Autistic: "Autistic", Non_Autistic: "Non-autistic" };

  const $ = (id) => document.getElementById(id);
  const els = {
    dropzone: $("dropzone"), input: $("file-input"), preview: $("preview"), prompt: $("drop-prompt"),
    status: $("status"), result: $("result"), label: $("result-label"), bars: $("bars"),
    note: $("result-note"), reset: $("reset"), metrics: $("metrics"),
  };

  let model = null;
  let meta = null;

  const setStatus = (msg, isError = false) => {
    els.status.textContent = msg;
    els.status.classList.toggle("error", isError);
  };
  const display = (name) => DISPLAY[name] || name.replace(/_/g, " ");
  const pct = (x) => `${(x * 100).toFixed(1)}%`;

  async function init() {
    try {
      const metaRes = await fetch(META_URL);
      if (!metaRes.ok) throw new Error(`metadata.json: HTTP ${metaRes.status}`);
      meta = await metaRes.json();
      renderMetrics(meta);

      await tf.ready();
      model = await tf.loadGraphModel(MODEL_URL);
      // Warm-up run so the first real prediction is fast.
      tf.tidy(() => { const out = model.predict(tf.zeros([1, ...meta.image_size, 3])); (Array.isArray(out) ? out : [out]).forEach((t) => t.dataSync()); });
      setStatus(`Model ready (${tf.getBackend()} backend). Choose a photo to begin.`);
    } catch (err) {
      console.error(err);
      setStatus("The model could not be loaded. Please refresh the page or try another browser.", true);
      els.metrics.innerHTML = '<p class="muted">Model metadata unavailable.</p>';
    }
  }

  function renderMetrics(m) {
    const t = m.test_metrics;
    const items = [
      ["Accuracy", t.accuracy],
      ["ROC AUC", t.roc_auc],
      ["Sensitivity", t.recall_autistic],
      ["Specificity", t.specificity],
      ["Precision", t.precision_autistic],
      ["F1 score", t.f1_autistic],
    ];
    els.metrics.innerHTML = items
      .map(([k, v]) => `<div class="metric"><div class="v">${k === "ROC AUC" ? v.toFixed(3) : pct(v)}</div><div class="k">${k}</div></div>`)
      .join("") +
      `<p class="metrics-foot">Measured on ${t.n_samples} held-out test images that the model never saw during training. Sensitivity, specificity and precision treat "Autistic" as the positive class.</p>`;
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Could not read that image."));
      img.src = src;
    });
  }

  async function classify(img) {
    const [h, w] = meta.image_size;
    const probs = tf.tidy(() => {
      const pixels = tf.browser.fromPixels(img, 3).toFloat();
      const resized = tf.image.resizeBilinear(pixels, [h, w], false, true);
      const out = model.predict(resized.expandDims(0));
      return (Array.isArray(out) ? out[0] : out).squeeze();
    });
    const values = Array.from(await probs.data());
    probs.dispose();
    return meta.class_names.map((name, i) => ({ name, p: values[i] }));
  }

  function renderResult(scores) {
    const sorted = [...scores].sort((a, b) => b.p - a.p);
    els.label.textContent = display(sorted[0].name);
    els.bars.innerHTML = sorted
      .map((s, i) => `
        <div class="bar-row${i === 0 ? " top" : ""}">
          <span>${display(s.name)}</span>
          <div class="bar-track" role="progressbar" aria-label="${display(s.name)} score" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${(s.p * 100).toFixed(1)}"><div class="bar-fill"></div></div>
          <span class="bar-value">${pct(s.p)}</span>
        </div>`)
      .join("");
    requestAnimationFrame(() => {
      els.bars.querySelectorAll(".bar-fill").forEach((el, i) => { el.style.width = pct(sorted[i].p); });
    });
    const margin = sorted[0].p - sorted[1].p;
    els.note.textContent = margin < 0.3
      ? "The scores are close, so the model is uncertain about this image. Either way, this is a similarity score, not a diagnosis."
      : "This is a similarity score to the model's training images, not a diagnosis.";
    els.result.hidden = false;
  }

  async function handleFile(file) {
    if (!file) return;
    if (!file.type.startsWith("image/")) { setStatus("Please choose an image file (JPG, PNG, WebP…).", true); return; }
    if (!model) { setStatus("The model is still loading. Please wait a moment and try again."); return; }

    const url = URL.createObjectURL(file);
    try {
      setStatus("Analysing…");
      const img = await loadImage(url);
      els.preview.src = url;
      els.preview.alt = "Selected photo";
      els.preview.hidden = false;
      els.prompt.hidden = true;
      renderResult(await classify(img));
      setStatus("");
    } catch (err) {
      console.error(err);
      setStatus(err.message || "Something went wrong analysing that image.", true);
    }
  }

  function reset() {
    els.result.hidden = true;
    els.preview.hidden = true;
    els.preview.removeAttribute("src");
    els.prompt.hidden = false;
    els.input.value = "";
    setStatus(model ? "Choose a photo to begin." : "");
    els.dropzone.focus();
  }

  els.input.addEventListener("change", () => handleFile(els.input.files[0]));
  els.dropzone.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); els.input.click(); } });
  ["dragenter", "dragover"].forEach((ev) => els.dropzone.addEventListener(ev, (e) => { e.preventDefault(); els.dropzone.classList.add("dragover"); }));
  ["dragleave", "drop"].forEach((ev) => els.dropzone.addEventListener(ev, (e) => { e.preventDefault(); els.dropzone.classList.remove("dragover"); }));
  els.dropzone.addEventListener("drop", (e) => handleFile(e.dataTransfer.files[0]));
  document.addEventListener("paste", (e) => {
    const item = [...(e.clipboardData?.items || [])].find((i) => i.type.startsWith("image/"));
    if (item) handleFile(item.getAsFile());
  });
  els.reset.addEventListener("click", reset);

  // Small hook used by automated tests to compare browser output with Keras.
  window.autismDemo = { classifyUrl: async (src) => classify(await loadImage(src)) };

  init();
})();
