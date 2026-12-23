import React, { useEffect, useState } from "react";

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function ImageConverterView() {
  const [source, setSource] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const [format, setFormat] = useState("image/webp");
  const [quality, setQuality] = useState(90);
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
    image.onload = () =>
      setDimensions({
        width: image.naturalWidth,
        height: image.naturalHeight,
      });
    image.onerror = () => setStatus("This image could not be opened.");
    image.src = url;
  };

  const convert = () => {
    if (!source || !preview) return;

    setBusy(true);
    setStatus("");

    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;

      const context = canvas.getContext("2d");
      if (!context) {
        setBusy(false);
        setStatus("Your browser could not create an image canvas.");
        return;
      }

      if (format === "image/jpeg") {
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, canvas.width, canvas.height);
      }

      context.drawImage(image, 0, 0);

      canvas.toBlob(
        (blob) => {
          setBusy(false);

          if (!blob || blob.type !== format) {
            setStatus(
              `${format.split("/")[1].toUpperCase()} encoding is not supported by this Electron version. Try PNG, JPEG, or WebP.`,
            );
            return;
          }

          const extension = format.split("/")[1].replace("jpeg", "jpg");
          downloadBlob(blob, `converted.${extension}`);
          setStatus(`Converted successfully to ${extension.toUpperCase()}.`);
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
          <h2>Image converter</h2>
          <p>Convert images between common web formats.</p>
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
                <strong>Select an image</strong>
                Click here to browse your files
              </span>
            )}
          </label>

          {source && (
            <div className="image-meta" style={{ marginTop: 8 }}>
              <span>
                {dimensions.width} × {dimensions.height}px
              </span>
              <span>{(source.size / 1024).toFixed(1)} KB</span>
              <span>{source.name}</span>
            </div>
          )}
        </div>

        <div className="image-settings">
          <div>
            <label className="tool-label">OUTPUT FORMAT</label>
            <select
              className="tool-select"
              value={format}
              onChange={(event) => setFormat(event.target.value)}
            >
              <option value="image/png">PNG · Lossless</option>
              <option value="image/jpeg">JPEG · Photos</option>
              <option value="image/webp">WebP · Web optimized</option>
              <option value="image/avif">AVIF · Modern format</option>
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
            <div className="tool-muted">Quality applies to lossy formats.</div>
          </div>

          <div>
            <label className="tool-label">SOURCE FILE</label>
            <div
              style={{
                border: "1px solid #ffffff12",
                borderRadius: 7,
                background: "#ffffff05",
                color: "#b9bfcc",
                fontSize: 11,
                overflow: "hidden",
                padding: 9,
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {source?.name ?? "No image selected"}
            </div>
          </div>

          <div className="image-actions">
            <button
              className="tool-button primary"
              disabled={!source || busy}
              onClick={convert}
            >
              {busy ? "Converting..." : "Convert and download"}
            </button>
          </div>
        </div>
      </div>

      {status && (
        <div
          className={
            status.includes("not supported") ? "image-error" : "tool-status"
          }
        >
          {status}
        </div>
      )}
    </div>
  );
}
