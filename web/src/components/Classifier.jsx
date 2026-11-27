import { useCallback, useEffect, useRef, useState } from "react";
import Disclosure from "./Disclosure.jsx";
import { LensMark, LockIcon, RefreshIcon, UploadIcon } from "./Icons.jsx";
import { displayName, loadImage, pct } from "../lib/image.js";
import { prefersReducedMotion, useCountUp } from "../lib/motion.js";

export const FILE_INPUT_ID = "photo-input";

// Inference takes ~100 ms; holding the scan briefly makes it clear something happened.
const MIN_SCAN_MS = 700;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export default function Classifier({ model }) {
  const { phase, progress, classifier } = model;
  const inputRef = useRef(null);
  const zoneRef = useRef(null);
  const [preview, setPreview] = useState(null);
  const [fileName, setFileName] = useState("");
  const [scores, setScores] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null); // { text, error }
  const [dragging, setDragging] = useState(false);
  const [runId, setRunId] = useState(0);

  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  const handleFile = useCallback(async (file) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setMessage({ text: "That file isn't an image. Try a JPG, PNG or WebP.", error: true });
      return;
    }
    if (!classifier) {
      setMessage({ text: "The model is still loading. Give it a few more seconds, then try again." });
      return;
    }
    const url = URL.createObjectURL(file);
    setBusy(true);
    setMessage(null);
    setScores(null);
    try {
      const img = await loadImage(url);
      setPreview(url);
      setFileName(file.name || "Pasted image");
      const [result] = await Promise.all([
        classifier.classify(img),
        prefersReducedMotion() ? null : wait(MIN_SCAN_MS),
      ]);
      setScores(result);
      setRunId((n) => n + 1);
    } catch (err) {
      console.error(err);
      setPreview(null);
      URL.revokeObjectURL(url); // revoking twice is harmless
      setMessage({ text: err.message || "Something went wrong reading that image.", error: true });
    } finally {
      setBusy(false);
    }
  }, [classifier]);

  useEffect(() => {
    const onPaste = (e) => {
      const item = [...(e.clipboardData?.items || [])].find((i) => i.type.startsWith("image/"));
      if (item) handleFile(item.getAsFile());
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [handleFile]);

  const reset = () => {
    setPreview(null);
    setScores(null);
    setMessage(null);
    setFileName("");
    if (inputRef.current) inputRef.current.value = "";
    zoneRef.current?.focus();
  };

  const zoneClass = ["dropzone", dragging && "is-dragging", preview && "has-image", busy && "is-scanning"]
    .filter(Boolean).join(" ");

  return (
    <div className="app-card">
      <div className="app-bar">
        <span className="app-title"><LensMark size={22} /> Classifier</span>
        <ModelStatus phase={phase} progress={progress} backend={classifier?.backend} />
      </div>

      <div className="app-body">
        <label
          ref={zoneRef}
          className={zoneClass}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") { e.preventDefault(); inputRef.current?.click(); }
          }}
          onDragEnter={(e) => { e.preventDefault(); setDragging(true); }}
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false); }}
          onDrop={(e) => { e.preventDefault(); setDragging(false); handleFile(e.dataTransfer.files[0]); }}
        >
          <input
            ref={inputRef} id={FILE_INPUT_ID} type="file" accept="image/*" hidden
            onChange={(e) => handleFile(e.target.files[0])}
          />
          <span className="corner tl" /><span className="corner tr" /><span className="corner bl" /><span className="corner br" />

          {preview ? (
            <img key={preview} src={preview} alt="The photo you chose" className="dropzone-img" />
          ) : (
            <span className="dropzone-empty">
              <span className="dropzone-icon"><UploadIcon size={22} /></span>
              <span className="dropzone-title">{dragging ? "Drop to analyse" : "Drop a face photo here"}</span>
              <span className="dropzone-sub">
                or <u>browse your files</u> · paste with <kbd>Ctrl</kbd> + <kbd>V</kbd>
              </span>
              <span className="dropzone-formats">JPG, PNG or WebP · a clear, front-facing face works best</span>
            </span>
          )}
          {busy && (
            <>
              <span className="scanline" aria-hidden="true" />
              <span className="scan-label" role="status">Analysing…</span>
            </>
          )}
          {preview && !busy && <span className="dropzone-replace">Click to replace</span>}
        </label>

        {message && <p className={`message${message.error ? " is-error" : ""}`} role="alert">{message.text}</p>}

        <div className="result-slot" aria-live="polite">
          {!busy && scores && <Result key={runId} scores={scores} fileName={fileName} onReset={reset} />}
        </div>
      </div>

      <div className="app-foot">
        <p className="privacy"><LockIcon size={14} /> Processed on your device. Nothing is uploaded.</p>
        <Disclosure title="Tips for a meaningful result">
          <ul className="tips-list">
            <li>Use a clear, front-facing photo of one face, cropped close, like the training images.</li>
            <li>Avoid heavy filters, sunglasses, strong shadows or a tiny face in a large scene.</li>
            <li>The model was trained on photos of children, so results for adults mean even less.</li>
          </ul>
        </Disclosure>
      </div>
    </div>
  );
}

function ModelStatus({ phase, progress, backend }) {
  if (phase === "error") {
    return <span className="status-chip is-error" role="status">Failed to load · refresh</span>;
  }
  if (phase === "ready") {
    return <span className="status-chip is-ready" role="status"><span className="pulse" />Model ready · {backend}</span>;
  }
  return (
    <span className="status-chip is-loading" role="status">
      <span className="ring" style={{ "--p": progress }} aria-hidden="true" />
      Loading model {Math.round(progress * 100)}%
    </span>
  );
}

function Result({ scores, fileName, onReset }) {
  const sorted = [...scores].sort((a, b) => b.p - a.p);
  const uncertain = sorted[0].p - sorted[1].p < 0.3;

  return (
    <div className="result">
      <div className="result-head stagger" style={{ "--s": 0 }}>
        <div>
          <p className="result-kicker">Most similar to</p>
          <p className="result-label">{displayName(sorted[0].name)} <span>group</span></p>
        </div>
        <span className={`chip ${uncertain ? "chip-warn" : "chip-ok"}`}>
          {uncertain ? "Low confidence" : "Clear margin"}
        </span>
      </div>

      <div className="bars">
        {sorted.map((s, i) => <Bar key={s.name} score={s} top={i === 0} index={i} />)}
      </div>

      <p className="result-note stagger" style={{ "--s": 3 }}>
        {uncertain
          ? "The two scores are close, so the model isn't sure about this image. Either way, this is a similarity score, not a diagnosis."
          : "This is a similarity score against the training photos, not a diagnosis."}
      </p>

      <div className="result-actions stagger" style={{ "--s": 4 }}>
        <span className="result-file" title={fileName}>{fileName}</span>
        <button type="button" className="btn btn-outline btn-sm" onClick={onReset}>
          <RefreshIcon size={15} /> Try another
        </button>
      </div>
    </div>
  );
}

function Bar({ score, top, index }) {
  const shown = useCountUp(score.p, true, 900);
  const label = displayName(score.name);
  return (
    <div className={`bar stagger${top ? " is-top" : ""}`} style={{ "--s": 1 + index }}>
      <div className="bar-head">
        <span>{label}</span>
        <span className="bar-value" aria-hidden="true">{pct(shown)}</span>
      </div>
      <div
        className="bar-track"
        role="progressbar"
        aria-label={`${label} score`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Number((score.p * 100).toFixed(1))}
        aria-valuetext={pct(score.p)}
      >
        <span className="bar-fill" style={{ "--w": score.p }} />
      </div>
    </div>
  );
}
