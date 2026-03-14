import { useState, useRef, useCallback, useEffect } from "react";

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [original, setOriginal] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sliderX, setSliderX] = useState(50);
  const [isDragging, setIsDragging] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploaded = e.target.files?.[0] ?? null;
    if (!uploaded) return;
    setFile(uploaded);
    setResult(null);
    setError(null);
    setSliderX(50);
    const url = URL.createObjectURL(uploaded);
    setOriginal(url);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const dropped = e.dataTransfer.files[0];
    if (!dropped || !dropped.type.startsWith("image/")) return;
    setFile(dropped);
    setResult(null);
    setError(null);
    setSliderX(50);
    const url = URL.createObjectURL(dropped);
    setOriginal(url);
  };

  const removeBackground = async () => {
    if (!file) return;
    setLoading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("image", file);
      const res = await fetch("/api/remove-bg", { method: "POST", body: formData });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? `Request failed (${res.status})`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      setResult(url);
      setSliderX(50);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const updateSlider = useCallback((clientX: number) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const pct = Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100));
    setSliderX(pct);
  }, []);

  const onMouseDown = (e: React.MouseEvent) => { e.preventDefault(); setIsDragging(true); };
  const onTouchStart = () => setIsDragging(true);

  useEffect(() => {
    const onMove = (e: MouseEvent) => { if (isDragging) updateSlider(e.clientX); };
    const onTouch = (e: TouchEvent) => { if (isDragging) updateSlider(e.touches[0].clientX); };
    const onUp = () => setIsDragging(false);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    window.addEventListener("touchmove", onTouch);
    window.addEventListener("touchend", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      window.removeEventListener("touchmove", onTouch);
      window.removeEventListener("touchend", onUp);
    };
  }, [isDragging, updateSlider]);

  const showSlider = original && result;

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;500;700&family=Inconsolata:wght@400;500&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: #0e0e0e; }
        .page {
          min-height: 100vh;
          background: #0e0e0e;
          font-family: 'Syne', sans-serif;
          color: #f0ede6;
          display: flex;
          flex-direction: column;
          align-items: center;
          padding: 48px 24px 64px;
        }
        .wordmark {
          font-size: 13px;
          font-family: 'Inconsolata', monospace;
          letter-spacing: 0.15em;
          color: #666;
          text-transform: uppercase;
          margin-bottom: 40px;
          align-self: flex-start;
        }
        .hero {
          text-align: center;
          margin-bottom: 40px;
        }
        .hero h1 {
          font-size: clamp(32px, 6vw, 56px);
          font-weight: 700;
          letter-spacing: -1.5px;
          line-height: 1.05;
          color: #f0ede6;
        }
        .hero h1 span {
          color: #c8f04d;
        }
        .hero p {
          font-size: 15px;
          color: #888;
          margin-top: 10px;
          font-family: 'Inconsolata', monospace;
        }
        .drop-zone {
          width: 100%;
          max-width: 680px;
          border: 1px dashed #333;
          border-radius: 16px;
          background: #161616;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 14px;
          cursor: pointer;
          transition: border-color 0.2s, background 0.2s;
          padding: 56px 24px;
        }
        .drop-zone:hover, .drop-zone.drag-over {
          border-color: #c8f04d;
          background: #161f02;
        }
        .upload-icon {
          width: 52px; height: 52px;
          border-radius: 12px;
          background: #222;
          border: 1px solid #333;
          display: flex; align-items: center; justify-content: center;
        }
        .drop-zone .label {
          font-size: 16px;
          font-weight: 500;
          color: #f0ede6;
        }
        .drop-zone .sublabel {
          font-size: 13px;
          font-family: 'Inconsolata', monospace;
          color: #555;
        }
        .browse-btn {
          font-family: 'Syne', sans-serif;
          font-size: 13px;
          font-weight: 500;
          background: transparent;
          color: #c8f04d;
          border: 1px solid #c8f04d33;
          padding: 7px 20px;
          border-radius: 8px;
          cursor: pointer;
          transition: background 0.15s;
        }
        .browse-btn:hover { background: #c8f04d18; }

        .workspace {
          width: 100%;
          max-width: 680px;
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        /* Before/after slider */
        .slider-wrap {
          position: relative;
          width: 100%;
          border-radius: 16px;
          overflow: hidden;
          background: repeating-conic-gradient(#1e1e1e 0% 25%, #181818 0% 50%) 0 0 / 20px 20px;
          user-select: none;
          cursor: col-resize;
          aspect-ratio: 4/3;
        }
        .slider-img {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: contain;
        }
        .after-clip {
          position: absolute;
          inset: 0;
          overflow: hidden;
        }
        .after-clip img {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: contain;
        }
        .divider-line {
          position: absolute;
          top: 0; bottom: 0;
          width: 2px;
          background: #c8f04d;
          transform: translateX(-50%);
          pointer-events: none;
        }
        .divider-handle {
          position: absolute;
          top: 50%;
          width: 36px; height: 36px;
          border-radius: 50%;
          background: #c8f04d;
          transform: translate(-50%, -50%);
          display: flex; align-items: center; justify-content: center;
          cursor: col-resize;
          box-shadow: 0 2px 12px #00000066;
        }
        .divider-handle svg { width: 16px; height: 16px; }
        .badge {
          position: absolute;
          top: 12px;
          font-size: 11px;
          font-family: 'Inconsolata', monospace;
          font-weight: 500;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          padding: 4px 10px;
          border-radius: 6px;
        }
        .badge-before {
          left: 12px;
          background: #0e0e0ecc;
          color: #888;
          border: 1px solid #333;
        }
        .badge-after {
          right: 12px;
          background: #c8f04d22;
          color: #c8f04d;
          border: 1px solid #c8f04d44;
        }

        /* Single image preview (before result) */
        .single-preview {
          position: relative;
          width: 100%;
          border-radius: 16px;
          overflow: hidden;
          background: #161616;
          border: 1px solid #282828;
          aspect-ratio: 4/3;
          display: flex; align-items: center; justify-content: center;
        }
        .single-preview img {
          max-width: 100%; max-height: 100%;
          object-fit: contain;
        }

        .actions {
          display: flex;
          gap: 10px;
        }
        .btn-main {
          flex: 1;
          font-family: 'Syne', sans-serif;
          font-size: 15px;
          font-weight: 500;
          background: #c8f04d;
          color: #0e0e0e;
          border: none;
          padding: 13px 24px;
          border-radius: 10px;
          cursor: pointer;
          transition: opacity 0.15s, transform 0.1s;
        }
        .btn-main:hover { opacity: 0.88; }
        .btn-main:active { transform: scale(0.98); }
        .btn-main:disabled { opacity: 0.35; cursor: not-allowed; transform: none; }
        .btn-ghost {
          font-family: 'Syne', sans-serif;
          font-size: 15px;
          font-weight: 500;
          background: transparent;
          color: #f0ede6;
          border: 1px solid #333;
          padding: 13px 20px;
          border-radius: 10px;
          cursor: pointer;
          transition: background 0.15s, transform 0.1s;
          white-space: nowrap;
          text-decoration: none;
          display: inline-flex; align-items: center; gap: 6px;
        }
        .btn-ghost:hover { background: #1e1e1e; }
        .btn-ghost:active { transform: scale(0.98); }
        .btn-retake {
          font-family: 'Syne', sans-serif;
          font-size: 15px;
          font-weight: 500;
          background: transparent;
          color: #666;
          border: 1px solid #2a2a2a;
          padding: 13px 18px;
          border-radius: 10px;
          cursor: pointer;
          transition: color 0.15s, border-color 0.15s;
          white-space: nowrap;
        }
        .btn-retake:hover { color: #f0ede6; border-color: #444; }

        .error-msg {
          font-family: 'Inconsolata', monospace;
          font-size: 13px;
          color: #ff6b6b;
          background: #ff6b6b11;
          border: 1px solid #ff6b6b33;
          border-radius: 8px;
          padding: 10px 14px;
        }

        /* Loading overlay on preview */
        .loading-overlay {
          position: absolute;
          inset: 0;
          background: #0e0e0ecc;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 14px;
          border-radius: 16px;
        }
        .spinner {
          width: 32px; height: 32px;
          border: 2px solid #333;
          border-top-color: #c8f04d;
          border-radius: 50%;
          animation: spin 0.7s linear infinite;
        }
        @keyframes spin { to { transform: rotate(360deg); } }
        .loading-text {
          font-family: 'Inconsolata', monospace;
          font-size: 13px;
          color: #888;
        }
      `}</style>

      <div className="page">
        <div className="wordmark">cutout.tool</div>

        <div className="hero">
          <h1>Remove <span>backgrounds</span><br />instantly</h1>
          <p>drag · drop · done</p>
        </div>

        {/* Upload zone — only shown when no image selected */}
        {!original && (
          <div
            className="drop-zone"
            onDragOver={(e) => { e.preventDefault(); e.currentTarget.classList.add("drag-over"); }}
            onDragLeave={(e) => e.currentTarget.classList.remove("drag-over")}
            onDrop={(e) => { e.currentTarget.classList.remove("drag-over"); handleDrop(e); }}
            onClick={() => inputRef.current?.click()}
          >
            <div className="upload-icon">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#888" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
            </div>
            <span className="label">Drop your image here</span>
            <span className="sublabel">PNG · JPG · WEBP · up to 10MB</span>
            <button className="browse-btn" onClick={(e) => { e.stopPropagation(); inputRef.current?.click(); }}>
              Browse files
            </button>
            <input ref={inputRef} type="file" accept="image/*" style={{ display: "none" }} onChange={handleUpload} />
          </div>
        )}

        {/* Workspace — shown once image is selected */}
        {original && (
          <div className="workspace">

            {/* Before/After slider (shown after processing) */}
            {showSlider ? (
              <div
                ref={containerRef}
                className="slider-wrap"
                onMouseDown={onMouseDown}
                onTouchStart={onTouchStart}
                onClick={(e) => updateSlider(e.clientX)}
              >
                {/* Before layer (original, full width) */}
                <img className="slider-img" src={original} alt="Original" draggable={false} />

                {/* After layer (result, clipped to right of divider) */}
                <div className="after-clip" style={{ left: `${sliderX}%` }}>
                  <img src={result!} alt="Result" draggable={false} style={{ left: `-${sliderX}%`, width: `${10000 / sliderX}%` }} />
                </div>

                {/* Divider */}
                <div style={{ position: "absolute", top: 0, bottom: 0, left: `${sliderX}%` }}>
                  <div className="divider-line" />
                  <div className="divider-handle">
                    <svg viewBox="0 0 16 16" fill="none">
                      <path d="M5 8H11M5 8L3 6M5 8L3 10M11 8L13 6M11 8L13 10" stroke="#0e0e0e" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </div>
                </div>

                <span className="badge badge-before">before</span>
                <span className="badge badge-after">after</span>
              </div>
            ) : (
              /* Single preview while waiting to process */
              <div className="single-preview">
                <img src={original} alt="Preview" />
                {loading && (
                  <div className="loading-overlay">
                    <div className="spinner" />
                    <span className="loading-text">removing background…</span>
                  </div>
                )}
              </div>
            )}

            {error && <div className="error-msg">{error}</div>}

            {/* Action buttons */}
            <div className="actions">
              {!result ? (
                <>
                  <button className="btn-main" onClick={removeBackground} disabled={loading}>
                    {loading ? "Processing…" : "Remove background"}
                  </button>
                  <button className="btn-retake" onClick={() => { setOriginal(null); setFile(null); setError(null); }}>
                    Cancel
                  </button>
                </>
              ) : (
                <>
                  <a href={result} download="no-bg.png" className="btn-ghost" style={{ flex: 1, justifyContent: "center" }}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="7 10 12 15 17 10" />
                      <line x1="12" y1="15" x2="12" y2="3" />
                    </svg>
                    Download PNG
                  </a>
                  <button className="btn-retake" onClick={() => { setOriginal(null); setFile(null); setResult(null); setError(null); setSliderX(50); }}>
                    Try another
                  </button>
                </>
              )}
            </div>

          </div>
        )}
      </div>
    </>
  );
}