import { Logo, REPO_URL, SECTIONS } from "./Header.jsx";

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="wrap">
        <div className="footer-grid">
          <div className="footer-brand">
            <Logo />
            <p>
              An academic research project exploring how a deep-learning model classifies facial images labelled
              autistic or non-autistic. Built with TensorFlow, TensorFlow.js and React.
            </p>
          </div>
          <nav aria-label="Footer: sections">
            <p className="footer-heading">On this page</p>
            <ul>{SECTIONS.map((s) => <li key={s.id}><a href={`#${s.id}`}>{s.label}</a></li>)}</ul>
          </nav>
          <nav aria-label="Footer: project">
            <p className="footer-heading">Project</p>
            <ul>
              <li><a href={REPO_URL} target="_blank" rel="noopener noreferrer">Source code</a></li>
              <li><a href={`${REPO_URL}#readme`} target="_blank" rel="noopener noreferrer">Documentation</a></li>
              <li><a href="https://www.kaggle.com/datasets/sha0401/autismdataset" target="_blank" rel="noopener noreferrer">Dataset on Kaggle</a></li>
            </ul>
          </nav>
        </div>
        <div className="footer-bottom">
          <p>AutismLens is a research demo, not a medical device. It cannot diagnose autism.</p>
          <a className="back-top" href="#top">Back to top ↑</a>
        </div>
      </div>
    </footer>
  );
}
