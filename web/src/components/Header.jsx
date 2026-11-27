import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useActiveSection, useScroll } from "../lib/motion.js";
import { GitHubIcon, LensMark } from "./Icons.jsx";

export const REPO_URL = "https://github.com/enoch-eazy/autism-model";

export const SECTIONS = [
  { id: "try", label: "Classifier" },
  { id: "how", label: "How it works" },
  { id: "performance", label: "Performance" },
  { id: "comparison", label: "Why this model" },
  { id: "limitations", label: "Limitations" },
];

export function Logo() {
  return (
    <span className="logo">
      <LensMark size={30} />
      <span className="logo-text">Autism<span>Lens</span></span>
    </span>
  );
}

export default function Header() {
  const { scrolled, progress } = useScroll();
  const active = useActiveSection(SECTIONS.map((s) => s.id));
  const [menuOpen, setMenuOpen] = useState(false);
  const navRef = useRef(null);
  const [pill, setPill] = useState(null);

  // Slide the highlight pill to the link for the section in view.
  useLayoutEffect(() => {
    const measure = () => {
      const link = active && navRef.current?.querySelector(`[data-id="${active}"]`);
      setPill(link ? { x: link.offsetLeft, w: link.offsetWidth } : null);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [active]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e) => e.key === "Escape" && setMenuOpen(false);
    const mq = window.matchMedia("(min-width: 1025px)");
    const onMq = () => mq.matches && setMenuOpen(false);
    window.addEventListener("keydown", onKey);
    mq.addEventListener("change", onMq);
    return () => { window.removeEventListener("keydown", onKey); mq.removeEventListener("change", onMq); };
  }, [menuOpen]);

  return (
    <header className={`site-header${scrolled ? " is-scrolled" : ""}${menuOpen ? " menu-open" : ""}`}>
      <div className="wrap header-inner">
        <a className="logo-link" href="#top" onClick={() => setMenuOpen(false)} aria-label="AutismLens, back to top">
          <Logo />
        </a>

        <nav className="nav" aria-label="Sections" ref={navRef}>
          <span
            className="nav-pill"
            aria-hidden="true"
            style={pill ? { transform: `translateX(${pill.x}px)`, width: pill.w, opacity: 1 } : { opacity: 0 }}
          />
          {SECTIONS.map((s) => (
            <a key={s.id} href={`#${s.id}`} data-id={s.id} aria-current={active === s.id ? "true" : undefined}>
              {s.label}
            </a>
          ))}
        </nav>

        <a className="btn btn-outline btn-sm gh-btn" href={REPO_URL} target="_blank" rel="noopener noreferrer">
          <GitHubIcon size={16} /> <span>GitHub</span>
        </a>

        <button
          type="button"
          className="menu-btn"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          aria-controls="mobile-menu"
          onClick={() => setMenuOpen((o) => !o)}
        >
          <span className="menu-btn-icon" aria-hidden="true"><span /><span /><span /></span>
        </button>
      </div>

      <div className="mobile-menu" id="mobile-menu" inert={!menuOpen}>
        <nav className="wrap" aria-label="Sections">
          {SECTIONS.map((s, i) => (
            <a key={s.id} href={`#${s.id}`} onClick={() => setMenuOpen(false)} style={{ "--i": i }}
               aria-current={active === s.id ? "true" : undefined}>
              {s.label}
            </a>
          ))}
          <a className="mobile-menu-gh" href={REPO_URL} target="_blank" rel="noopener noreferrer" style={{ "--i": SECTIONS.length }}>
            <GitHubIcon size={16} /> View source on GitHub
          </a>
        </nav>
      </div>
      <button
        type="button"
        className="menu-scrim"
        aria-hidden="true"
        tabIndex={-1}
        onClick={() => setMenuOpen(false)}
      />

      <div className="scroll-progress" aria-hidden="true" style={{ transform: `scaleX(${progress})` }} />
    </header>
  );
}
