import Reveal from "./Reveal.jsx";

/** A page section with an eyebrow, title and optional intro. */
export default function Section({ id, eyebrow, title, intro, children, className = "", center = false }) {
  const titleId = `${id}-title`;
  return (
    <section className={`section ${className}`} id={id} aria-labelledby={titleId}>
      <div className="wrap">
        <Reveal className={`section-head${center ? " is-center" : ""}`}>
          {eyebrow && <p className="eyebrow">{eyebrow}</p>}
          <h2 id={titleId}>{title}</h2>
          {intro && <p className="section-intro">{intro}</p>}
        </Reveal>
        {children}
      </div>
    </section>
  );
}
