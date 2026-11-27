import { useEffect, useState } from "react";
import { loadImage } from "./image.js";

const META_URL = `${import.meta.env.BASE_URL}model/metadata.json`;

/** Loads metadata.json, then the TF.js model (lazily imported). */
export function useModel() {
  const [state, setState] = useState({ phase: "loading", progress: 0, meta: null, classifier: null, error: null });

  useEffect(() => {
    let cancelled = false;
    const update = (patch) => !cancelled && setState((s) => ({ ...s, ...patch }));

    (async () => {
      try {
        const res = await fetch(META_URL);
        if (!res.ok) throw new Error(`metadata.json: HTTP ${res.status}`);
        const meta = await res.json();
        update({ meta });

        const { createClassifier } = await import("./classifier.js");
        const classifier = await createClassifier(meta, (p) => update({ progress: p }));
        update({ phase: "ready", progress: 1, classifier });

        // Small hook used by automated tests to compare browser output with Keras.
        window.autismDemo = { classifyUrl: async (src) => classifier.classify(await loadImage(src)) };
      } catch (err) {
        console.error(err);
        update({ phase: "error", error: err });
      }
    })();

    return () => { cancelled = true; };
  }, []);

  return state;
}
