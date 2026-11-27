import Classifier, { FILE_INPUT_ID } from "./Classifier.jsx";
import { AlertIcon, ArrowRight, LockIcon, PercentIcon, CodeIcon, UploadIcon } from "./Icons.jsx";
import { pct } from "../lib/image.js";

export default function Hero({ model }) {
  const t = model.meta?.test_metrics;

  return (
    <section className="hero" id="top">
      <div className="hero-bg" aria-hidden="true" />
      <div className="wrap hero-grid">
        <div className="hero-copy">
          <p className="badge hero-in" style={{ "--d": 0 }}>
            <span className="badge-dot" /> Research demo · runs entirely in your browser
          </p>
          <h1 className="hero-in" style={{ "--d": 1 }}>
            Classifying facial images for <span className="hl">autism research</span>
          </h1>
          <p className="lede hero-in" style={{ "--d": 2 }}>
            AutismLens is a deep-learning classifier trained on a public dataset of children's face photos labelled
            autistic or non-autistic. Upload a photo to see which group it most resembles, and explore how
            the model was built and how well it performs.
          </p>

          <div className="hero-actions hero-in" style={{ "--d": 3 }}>
            <label htmlFor={FILE_INPUT_ID} className="btn btn-primary btn-lg">
              <UploadIcon size={18} /> Upload a photo
            </label>
            <a href="#how" className="btn btn-ghost btn-lg">
              How it works <ArrowRight size={18} />
            </a>
          </div>

          <ul className="trust hero-in" style={{ "--d": 4 }}>
            <li><PercentIcon size={16} /><span><b>{t ? pct(t.accuracy) : "—"}</b> test accuracy</span></li>
            <li><LockIcon size={16} /><span><b>0</b> photos uploaded</span></li>
            <li><CodeIcon size={16} /><span><b>Open</b> source</span></li>
          </ul>

          <aside className="callout callout-warn hero-in" style={{ "--d": 5 }} role="note" aria-labelledby="notice-title">
            <span className="callout-icon"><AlertIcon size={18} /></span>
            <div>
              <h2 id="notice-title">Not a diagnostic tool</h2>
              <p>
                Autism is diagnosed by qualified clinicians through behavioural and developmental assessment. A photo
                cannot diagnose autism. This model only reports how much an image resembles one of two groups of
                photos in its training dataset, and it can be wrong. Do not use its output to make decisions about
                anyone. If you have concerns about a child's development, please speak to a healthcare professional.
              </p>
            </div>
          </aside>
        </div>

        <div className="hero-app hero-in" style={{ "--d": 2 }} id="try">
          <Classifier model={model} />
        </div>
      </div>
    </section>
  );
}
