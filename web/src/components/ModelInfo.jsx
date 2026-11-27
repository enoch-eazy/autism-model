import CountUp from "./CountUp.jsx";
import Disclosure from "./Disclosure.jsx";
import Reveal from "./Reveal.jsx";
import Section from "./Section.jsx";
import { AlertIcon, DatabaseIcon, HeartIcon, PercentIcon, ScaleIcon, UsersIcon } from "./Icons.jsx";
import { displayName, pct } from "../lib/image.js";
import { useInView } from "../lib/motion.js";

/* ---------------- Performance ---------------- */

export function PerformanceSection({ meta, failed }) {
  return (
    <Section
      id="performance"
      eyebrow="Performance"
      title="How well does it do?"
      intro="All numbers are measured on held-out test images the model never saw during training or model selection."
    >
      {meta ? <Bento t={meta.test_metrics} /> : (
        <p className="muted">{failed ? "Model metadata isn't available right now." : "Loading…"}</p>
      )}
    </Section>
  );
}

function Bento({ t }) {
  const cm = t.confusion_matrix;
  const rates = [
    ["Sensitivity", t.recall_autistic, "Of the images labelled autistic, how many it caught"],
    ["Specificity", t.specificity, "Of the images labelled non-autistic, how many it got right"],
    ["Precision", t.precision_autistic, "When it said autistic, how often the label agreed"],
    ["F1 score", t.f1_autistic, "Balance of precision and sensitivity"],
  ];

  return (
    <div className="bento">
      <Reveal className="card bento-summary">
        <p className="card-label"><PercentIcon size={16} /> Accuracy</p>
        <Gauge value={t.accuracy} />
        <p className="card-foot summary-foot">
          Correct on <b>{cm ? cm.rows_true_cols_pred[0][0] + cm.rows_true_cols_pred[1][1] : "—"}</b> of {t.n_samples} test
          images. A random guess would score about 50%.
        </p>

        <div className="summary-auc">
          <p className="card-label"><ScaleIcon size={16} /> ROC AUC</p>
          <p className="big-num"><CountUp value={t.roc_auc} format={(v) => v.toFixed(3)} /></p>
          <p className="card-foot">
            How well the scores separate the two groups across every threshold. 1.0 is perfect, 0.5 is chance.
          </p>
        </div>
      </Reveal>

      <Reveal className="card bento-rates" delay={160}>
        <p className="card-label"><UsersIcon size={16} /> Per-class rates</p>
        <RateBars rates={rates} />
        <p className="card-foot">"Autistic" is treated as the positive class.</p>
      </Reveal>

      {cm && (
        <Reveal className="card bento-cm" delay={120}>
          <p className="card-label"><DatabaseIcon size={16} /> Confusion matrix · {t.n_samples} test images</p>
          <div className="cm-wrap">
            <table className="cm">
              <thead>
                <tr>
                  <td />
                  {cm.labels.map((l) => <th scope="col" key={l}>Predicted {displayName(l).toLowerCase()}</th>)}
                </tr>
              </thead>
              <tbody>
                {cm.rows_true_cols_pred.map((row, i) => (
                  <tr key={cm.labels[i]}>
                    <th scope="row">Labelled {displayName(cm.labels[i]).toLowerCase()}</th>
                    {row.map((n, j) => (
                      <td key={j} className={i === j ? "is-hit" : "is-miss"}>
                        <CountUp value={n} format={(v) => Math.round(v)} />
                        <span className="cm-tag">{i === j ? "Correct" : "Wrong"}</span>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="card-foot">
            These come from a small test set drawn from the same source as the training data, so they say little
            about how the model would do on other photos.
          </p>
        </Reveal>
      )}
    </div>
  );
}

function Gauge({ value }) {
  const [ref, inView] = useInView({ threshold: 0.5 });
  return (
    <div className="gauge" ref={ref}>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle className="gauge-track" cx="60" cy="60" r="50" pathLength="100" />
        <circle
          className="gauge-fill" cx="60" cy="60" r="50" pathLength="100"
          style={{ strokeDasharray: `${inView ? value * 100 : 0} 100` }}
        />
      </svg>
      <span className="gauge-value"><CountUp value={value} format={(v) => pct(v)} /></span>
    </div>
  );
}

function RateBars({ rates }) {
  const [ref, inView] = useInView({ threshold: 0.4 });
  return (
    <dl className={`rates${inView ? " is-in" : ""}`} ref={ref}>
      {rates.map(([k, v, hint], i) => (
        <div key={k} className="rate" style={{ "--i": i }}>
          <dt>{k} <span className="rate-hint">{hint}</span></dt>
          <dd>
            <span className="rate-value">{pct(v)}</span>
            <span className="rate-track" aria-hidden="true"><span style={{ "--w": v }} /></span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

/* ---------------- Model details ---------------- */

export function DetailsSection() {
  const specs = [
    ["Base network", "EfficientNetB0, pre-trained on ImageNet, frozen"],
    ["Classifier head", "Global average pooling → Dense(128, ReLU) → Dense(2, softmax)"],
    ["Input", "224 × 224 RGB, raw 0–255 pixel values"],
    ["Training data", <><a href="https://www.kaggle.com/datasets/sha0401/autismdataset" target="_blank" rel="noopener noreferrer">AutismDataset</a> (Kaggle), 2,940 face images, 50/50 classes</>],
    ["Split", "2,352 train · 294 validation · 294 test (seed 42)"],
    ["Runtime", "TensorFlow.js in the browser, float16 weights, about 8 MB"],
  ];

  return (
    <Section
      id="model"
      eyebrow="Under the hood"
      title="Model details"
      intro="Transfer learning: a network that already understands images, with a small classifier trained on top."
    >
      <div className="details">
        <Reveal as="dl" className="card spec-list">
          {specs.map(([k, v]) => (
            <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
          ))}
        </Reveal>

        <Reveal className="details-side" delay={100}>
          <Disclosure title="How was it trained?" defaultOpen>
            <p>
              The EfficientNetB0 layers stay frozen, acting as a fixed feature extractor. Only the two dense layers
              on top are trained, for up to 10 epochs, keeping the epoch with the best validation accuracy.
            </p>
          </Disclosure>
          <Disclosure title="Does the browser give the same answer as Python?">
            <p>
              Yes. Photos are resized to 224 × 224 without cropping, exactly as in training. The browser version was
              checked against the Keras model on all 294 test images and gets the same 84.4% accuracy.
            </p>
          </Disclosure>
          <Disclosure title="Where can I see the code?">
            <p>
              The training script, the original research notebook and this web app are all open source on GitHub.
              The README explains how to reproduce the results.
            </p>
          </Disclosure>
        </Reveal>
      </div>
    </Section>
  );
}

/* ---------------- Limitations ---------------- */

export function LimitationsSection() {
  const items = [
    ["Uncontrolled data", "The dataset was collected from the internet. Labels, ages, ethnicities and photo conditions are not controlled, and the model may be picking up on those instead of anything meaningful."],
    ["Small test set", "Accuracy on a small test set from the same source says nothing about real-world reliability."],
    ["Scores aren't probabilities", "A confidence score is not a probability that a person is autistic."],
    ["Children only", "The training photos are of children. On adults, the output is even less meaningful."],
  ];
  return (
    <Section
      id="limitations"
      eyebrow="Limitations"
      title="What this model can't tell you"
      intro="Please read these before drawing any conclusion from a result."
    >
      <ul className="limits">
        {items.map(([title, text], i) => (
          <Reveal as="li" className="card limit" key={title} delay={i * 80}>
            <span className="limit-icon"><AlertIcon size={18} /></span>
            <h3>{title}</h3>
            <p>{text}</p>
          </Reveal>
        ))}
      </ul>

      <Reveal className="concern">
        <span className="concern-icon"><HeartIcon size={22} /></span>
        <div>
          <h3>Concerned about a child's development?</h3>
          <p>
            Speak to a GP, paediatrician or health visitor. Autism is identified through a developmental assessment
            by qualified professionals, not from a photo.
          </p>
        </div>
      </Reveal>
    </Section>
  );
}
