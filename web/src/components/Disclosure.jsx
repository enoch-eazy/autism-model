import { useId, useState } from "react";

/** Accordion row whose body animates its height open and closed. */
export default function Disclosure({ title, children, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();

  return (
    <div className={`disclosure${open ? " is-open" : ""}`}>
      <button
        type="button"
        className="disclosure-trigger"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
      >
        <span>{title}</span>
        <span className="disclosure-icon" aria-hidden="true" />
      </button>
      <div className="disclosure-panel" id={id} role="region" inert={!open}>
        <div className="disclosure-inner">{children}</div>
      </div>
    </div>
  );
}
