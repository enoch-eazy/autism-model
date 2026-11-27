/* Browser inference with TensorFlow.js.
 *
 * Preprocessing matches training (tf.keras.utils.image_dataset_from_directory):
 * decode to RGB, bilinear resize to 224x224 without cropping (half-pixel
 * centres, no antialias), keep raw 0-255 float values. EfficientNetB0 does its
 * own rescaling/normalisation inside the model.
 */
import * as tf from "@tensorflow/tfjs-core";
import "@tensorflow/tfjs-backend-webgl";
import "@tensorflow/tfjs-backend-cpu";
import { loadGraphModel } from "@tensorflow/tfjs-converter";

const BASE = import.meta.env.BASE_URL;
const MODEL_URL = `${BASE}model/model.json`;

export async function createClassifier(meta, onProgress) {
  await tf.ready();
  const model = await loadGraphModel(MODEL_URL, { onProgress });

  // Warm-up run so the first real prediction is fast.
  tf.tidy(() => {
    const out = model.predict(tf.zeros([1, ...meta.image_size, 3]));
    (Array.isArray(out) ? out : [out]).forEach((t) => t.dataSync());
  });

  async function classify(img) {
    const [h, w] = meta.image_size;
    const probs = tf.tidy(() => {
      // Functional ops only: the modular tfjs-core build doesn't register chained methods.
      const pixels = tf.cast(tf.browser.fromPixels(img, 3), "float32");
      const resized = tf.image.resizeBilinear(pixels, [h, w], false, true);
      const out = model.predict(tf.expandDims(resized, 0));
      return tf.squeeze(Array.isArray(out) ? out[0] : out);
    });
    const values = Array.from(await probs.data());
    probs.dispose();
    return meta.class_names.map((name, i) => ({ name, p: values[i] }));
  }

  return { classify, backend: tf.getBackend() };
}
