import Disclosure from "./Disclosure.jsx";
import Reveal from "./Reveal.jsx";
import Section from "./Section.jsx";
import { useInView } from "../lib/motion.js";
import { FeatherIcon, ScaleIcon, ShieldIcon, TargetIcon } from "./Icons.jsx";

// From the research notebook (README "Model comparison"): 10 epochs, same 80/10/10 split.
const MODELS = [
  { name: "Custom CNN", approach: "3 conv blocks, trained from scratch", train: 97.9, val: 70.8, best: 72.1 },
  { name: "MobileNetV2", approach: "ImageNet weights, frozen + dense head", train: 82.8, val: 71.4, best: 71.8 },
  { name: "EfficientNetB0", approach: "ImageNet weights, frozen + dense head", train: 94.6, val: 85.4, best: 85.4, chosen: true },
  { name: "ResNet50", approach: "ImageNet weights, frozen + dense head", train: 93.1, val: 81.0, best: 82.7 },
];

const MIN = 60;
const MAX = 100;
const TICKS = [60, 70, 80, 90, 100];
const pos = (v) => ((v - MIN) / (MAX - MIN)) * 100;
const gap = (m) => (m.train - m.val).toFixed(1);

export default function Comparison() {
  return (
    <Section
      id="comparison"
      eyebrow="Model selection"
      title="Why EfficientNetB0 out of four models?"
      intro="The research notebook trained four models on the same split for 10 epochs. EfficientNetB0 came out ahead on the measures that matter."
    >
      <Reveal className="card chart-card"><DumbbellChart /></Reveal>

      <ol className="reasons">
        <Reveal as="li" className="card reason">
          <span className="reason-icon"><TargetIcon size={20} /></span>
          <h3>Highest accuracy on unseen images</h3>
          <p>
            Its best validation accuracy was <strong>85.4%</strong>, ahead of ResNet50 (82.7%), the custom CNN (72.1%)
            and MobileNetV2 (71.8%). Validation accuracy is what matters, because it shows how a model handles
            photos it hasn't seen.
          </p>
        </Reveal>
        <Reveal as="li" className="card reason" delay={80}>
          <span className="reason-icon"><ScaleIcon size={20} /></span>
          <h3>Least overfitting</h3>
          <p>
            The gap between training and validation accuracy was <strong>9.2 points</strong>, the smallest of the
            four. The custom CNN reached 97.9% on its training photos but only 70.8% on new ones, a 27-point gap:
            it had largely memorised the training set. Starting from ImageNet weights helps, because the network
            already knows general visual features and only a small head has to be learned from 2,352 photos.
          </p>
        </Reveal>
        <Reveal as="li" className="card reason" delay={160}>
          <span className="reason-icon"><ShieldIcon size={20} /></span>
          <h3>Confirmed on the test set</h3>
          <p>
            The model was picked using the validation set, and the 294 test images were kept aside until the end.
            On them it scored <strong>84.4%</strong>, close to its 85.4% validation score, so the choice wasn't a
            fluke of the validation split.
          </p>
        </Reveal>
        <Reveal as="li" className="card reason" delay={240}>
          <span className="reason-icon"><FeatherIcon size={20} /></span>
          <h3>Small enough for a browser</h3>
          <p>
            EfficientNetB0 has about 5.3 million parameters, against roughly 25.6 million for ResNet50, so the
            whole model fits in an 8 MB download. Accuracy decided the choice, but this is what makes the
            in-browser demo practical.
          </p>
        </Reveal>
      </ol>

      <Reveal as="p" className="callout callout-info caveat">
        <b>A fair caveat:</b> the lead over ResNet50 is 2.7 points, about 8 of the 294 validation images, from a single
        training run with one random seed. EfficientNetB0 is a sound choice here, but not an overwhelming one.
      </Reveal>

      <Reveal>
        <Disclosure title="See the full comparison as a table">
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Model</th>
                  <th scope="col">Approach</th>
                  <th scope="col" className="r">Train acc. (epoch 10)</th>
                  <th scope="col" className="r">Val. acc. (epoch 10)</th>
                  <th scope="col" className="r">Best val. acc.</th>
                  <th scope="col" className="r">Gap</th>
                </tr>
              </thead>
              <tbody>
                {MODELS.map((m) => (
                  <tr key={m.name} className={m.chosen ? "is-chosen" : undefined}>
                    <th scope="row">{m.name}{m.chosen && <span className="chosen-tag">deployed</span>}</th>
                    <td>{m.approach}</td>
                    <td className="r num">{m.train.toFixed(1)}%</td>
                    <td className="r num">{m.val.toFixed(1)}%</td>
                    <td className="r num">{m.best.toFixed(1)}%</td>
                    <td className="r num">{gap(m)} pts</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Disclosure>
      </Reveal>
    </Section>
  );
}

function DumbbellChart() {
  const [ref, inView] = useInView({ threshold: 0.3 });

  return (
    <figure ref={ref} className={`dumbbell${inView ? " is-in" : ""}`}>
      <figcaption className="dumbbell-head">
        <span className="dumbbell-title">Training vs validation accuracy at epoch 10</span>
        <span className="legend" aria-hidden="true">
          <span className="legend-item"><span className="key key-train" />Training</span>
          <span className="legend-item"><span className="key key-val" />Validation</span>
        </span>
      </figcaption>

      <div className="dumbbell-plot">
        <div className="dumbbell-axis" aria-hidden="true">
          <span />
          <span className="axis-track">
            {TICKS.map((t) => (
              <span key={t} className="tick" style={{ left: `${pos(t)}%` }}>{t}%</span>
            ))}
          </span>
          <span />
        </div>

        <ul className="dumbbell-rows">
          {MODELS.map((m, i) => (
            <li
              key={m.name}
              className={`dumbbell-row${m.chosen ? " is-chosen" : ""}`}
              tabIndex={0}
              aria-label={`${m.name}: training ${m.train}%, validation ${m.val}%, gap ${gap(m)} points${m.chosen ? ". Deployed model." : ""}`}
              style={{ "--i": i }}
            >
              <span className="row-name">
                {m.name}
                {m.chosen && <span className="chosen-tag">deployed</span>}
              </span>
              <span className="row-track" aria-hidden="true" style={{ "--a": `${pos(m.val)}%`, "--b": `${pos(m.train)}%` }}>
                <span className="gridlines">
                  {TICKS.map((t) => <span key={t} style={{ left: `${pos(t)}%` }} />)}
                </span>
                <span className="connector" />
                <span className="dot dot-val" style={{ "--x": `${pos(m.val)}%` }}>
                  <span className="dot-label">{m.val.toFixed(1)}</span>
                </span>
                <span className="dot dot-train" style={{ "--x": `${pos(m.train)}%` }} />
                <span className="tooltip" role="presentation">
                  <strong>{m.name}</strong>
                  <span>Training <b>{m.train.toFixed(1)}%</b></span>
                  <span>Validation <b>{m.val.toFixed(1)}%</b></span>
                  <span>Gap <b>{gap(m)} pts</b></span>
                </span>
              </span>
              <span className="row-gap num" aria-hidden="true">
                <span className="row-gap-label">gap</span> {gap(m)}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </figure>
  );
}
