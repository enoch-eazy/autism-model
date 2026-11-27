import Reveal from "./Reveal.jsx";
import Section from "./Section.jsx";
import { ChartIcon, ChipIcon, UploadIcon } from "./Icons.jsx";

const STEPS = [
  {
    icon: UploadIcon,
    title: "Add a photo",
    text: "Choose, drop or paste a photo of a face. It's read straight into the page and never sent to a server.",
    detail: "Resized to 224 × 224 px",
  },
  {
    icon: ChipIcon,
    title: "The model looks for patterns",
    text: "EfficientNetB0, pre-trained on ImageNet, turns the image into 1,280 visual features. A small trained head compares them with what it learned.",
    detail: "TensorFlow.js · WebGL",
  },
  {
    icon: ChartIcon,
    title: "You get a similarity score",
    text: "Two scores that add up to 100%: how much the photo resembles each group of training images. It's a similarity, not a diagnosis.",
    detail: "Softmax over 2 classes",
  },
];

export default function HowItWorks() {
  return (
    <Section
      id="how"
      eyebrow="How it works"
      title="From photo to score in three steps"
      intro="Everything happens on your device. The 8 MB model downloads once, then each photo takes a fraction of a second."
      center
    >
      <ol className="steps">
        {STEPS.map(({ icon: Icon, title, text, detail }, i) => (
          <Reveal as="li" className="step" key={title} delay={i * 120}>
            <span className="step-icon"><Icon size={22} /></span>
            <span className="step-num">Step {i + 1}</span>
            <h3>{title}</h3>
            <p>{text}</p>
            <span className="step-detail">{detail}</span>
          </Reveal>
        ))}
      </ol>
    </Section>
  );
}
