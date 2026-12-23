import React, { useEffect, useState } from "react";

type ImageSize = { width: number; height: number };

const presets: { label: string; width: number; height: number }[] = [
  { label: "HD", width: 1280, height: 720 },
  { label: "Full HD", width: 1920, height: 1080 },
  { label: "Square", width: 1080, height: 1080 },
  { label: "Instagram", width: 1080, height: 1350 },
];

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function ImageResizerView() {
  const [source, setSource] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [original, setOriginal] = useState<ImageSize | null>(null);
  const [width, setWidth] = useState("800");
  const [height, setHeight] = useState("600");
  const [locked, setLocked] = useState(true);
  const [format, setFormat] = useState("image/png");
  const [quality, setQuality] = useState(92);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  const selectFile = (file?: File) => {
    if (!file || !file.type.startsWith("image/")) return;

    setSource(file);
    setStatus("");
    const url = URL.createObjectURL(file);
    setPreview(url);

    const image = new Image();
    image.onload = () => {
      const size = { width: image.naturalWidth, height: image.naturalHeight };
      setOriginal(size);
      setWidth(String(size.width));
      setHeight(String(size.height));
    };
    image.onerror = () => setStatus("This image could not be opened.");
    image.src = url;
  };

  const changeWidth = (next: string) => {
    setWidth(next);
    const value = Number(next);
    if (locked && original && value > 0) {
      setHeight(String(Math.round((value * original.height) / original.width)));
    }
  };

  const changeHeight = (next: string) => {
    setHeight(next);
    const value = Number(next);
    if (locked && original && value > 0) {
      setWidth(String(Math.round((value * original.width) / original.height)));
    }
  };

  const resize = () => {
    const targetWidth = Number(width);
    const targetHeight = Number(height);

    if (!preview || !source) return;
    if (
      !Number.isInteger(targetWidth) ||
      !Number.isInteger(targetHeight) ||
      targetWidth < 1 ||
      targetHeight < 1 ||
      targetWidth > 8192 ||
      targetHeight > 8192
    ) {
      setStatus("Enter dimensions between 1 and 8192 pixels.");
      return;
    }

    setBusy(true);
    setStatus("");

    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = targetWidth;
      canvas.height = targetHeight;

      const context = canvas.getContext("2d");
      if (!context) {
        setBusy(false);
        setStatus("Your browser could not create an image canvas.");
        return;
      }

      if (format === "image/jpeg") {
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, targetWidth, targetHeight);
      }

      context.drawImage(image, 0, 0, targetWidth, targetHeight);
      canvas.toBlob(
        (blob) => {
          setBusy(false);
          if (!blob) {
            setStatus("Image export failed.");
            return;
          }
          const extension = format.split("/")[1].replace("jpeg", "jpg");
          downloadBlob(blob, `resized.${extension}`);
          setStatus(`Exported ${targetWidth} × ${targetHeight} image.`);
        },
        format,
        quality / 100,
      );
    };
    image.onerror = () => {
      setBusy(false);
      setStatus("Could not decode the selected image.");
    };
    image.src = preview;
  };

  return (
    <div className="addon-tool">
      <div className="tool-heading">
        <div>
          <h2>Image resizer</h2>
          <p>Resize images locally while preserving their aspect ratio.</p>
        </div>
      </div>

      <div className="image-workspace">
        <div>
          <label className="image-drop">
            <input
              type="file"
              accept="image/*"
              hidden
              onChange={(event) => selectFile(event.target.files?.[0])}
            />
            {preview ? (
              <img src={preview} alt="Selected image preview" />
            ) : (
              <span className="image-empty">
                <strong>Choose an image</strong>
                Click here to browse your files
              </span>
            )}
          </label>
          {source && original && (
            <div className="image-meta" style={{ marginTop: 8 }}>
              <span>
                {original.width} × {original.height}px
              </span>
              <span>{(source.size / 1024).toFixed(1)} KB</span>
              <span>{source.name}</span>
            </div>
          )}
        </div>

        <div className="image-settings">
          <div>
            <label className="tool-label">DIMENSIONS</label>
            <div className="image-field-row">
              <div>
                <label className="tool-label">Width</label>
                <input
                  className="tool-input"
                  type="number"
                  min="1"
                  max="8192"
                  value={width}
                  onChange={(event) => changeWidth(event.target.value)}
                />
              </div>
              <div>
                <label className="tool-label">Height</label>
                <input
                  className="tool-input"
                  type="number"
                  min="1"
                  max="8192"
                  value={height}
                  onChange={(event) => changeHeight(event.target.value)}
                />
              </div>
            </div>
          </div>

          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              fontSize: 11,
            }}
          >
            <input
              type="checkbox"
              checked={locked}
              onChange={(event) => setLocked(event.target.checked)}
            />
            Maintain aspect ratio
          </label>

          <div>
            <label className="tool-label">PRESETS</label>
            <select
              className="tool-select"
              defaultValue=""
              onChange={(event) => {
                const preset = presets.find(
                  (item) => item.label === event.target.value,
                );
                if (!preset) return;
                setLocked(false);
                setWidth(String(preset.width));
                setHeight(String(preset.height));
              }}
            >
              <option value="" disabled>
                Choose a size...
              </option>
              {presets.map((preset) => (
                <option key={preset.label} value={preset.label}>
                  {preset.label} · {preset.width} × {preset.height}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="tool-label">OUTPUT FORMAT</label>
            <select
              className="tool-select"
              value={format}
              onChange={(event) => setFormat(event.target.value)}
            >
              <option value="image/png">PNG</option>
              <option value="image/jpeg">JPEG</option>
              <option value="image/webp">WebP</option>
            </select>
          </div>

          <div>
            <label className="tool-label">QUALITY · {quality}%</label>
            <input
              type="range"
              min="10"
              max="100"
              value={quality}
              onChange={(event) => setQuality(Number(event.target.value))}
              style={{ width: "100%", accentColor: "#8297ff" }}
            />
          </div>

          <div className="image-actions">
            <button
              className="tool-button primary"
              disabled={!source || busy}
              onClick={resize}
            >
              {busy ? "Resizing..." : "Resize and download"}
            </button>
          </div>
        </div>
      </div>

      {status && <div className="tool-status">{status}</div>}
    </div>
  );
}
