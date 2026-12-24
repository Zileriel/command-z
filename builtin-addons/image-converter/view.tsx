import React, { useEffect, useState } from "react";
import type { AddonViewProps } from "command-z-addon";
import { Button, Card, Input, Select, useSubmit } from "command-z-addon/ui";
import "./style.css";

export default function View({ search }: AddonViewProps) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [dimensions, setDimensions] = useState("");
  const [format, setFormat] = useState("image/webp");
  const [quality, setQuality] = useState(90);
  const [status, setStatus] = useState("");
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    return () => {
      if (preview) {
        URL.revokeObjectURL(preview);
      }
    };
  }, [preview]);

  const selectFile = (next?: File) => {
    if (!next) return;

    if (!next.type.startsWith("image/")) {
      setStatus("Please select a valid image.");
      return;
    }

    setFile(next);
    setPreview(URL.createObjectURL(next));
    setDimensions("");
    setStatus("");
  };

  const convert = () => {
    if (!file || !preview) return;

    setStatus("Converting...");

    const image = new Image();

    image.onerror = () => {
      setStatus("Could not decode the selected image.");
    };

    image.onload = () => {
      const canvas = document.createElement("canvas");

      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;

      const context = canvas.getContext("2d");

      if (!context) {
        setStatus("Could not create an image canvas.");
        return;
      }

      if (format === "image/jpeg") {
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, canvas.width, canvas.height);
      }

      context.drawImage(image, 0, 0);

      canvas.toBlob(
        (blob) => {
          if (!blob || blob.type !== format) {
            setStatus("This output format is not supported.");
            return;
          }

          const extension =
            format === "image/jpeg" ? "jpg" : format.split("/")[1];

          const name = file.name.replace(/\.[^.]+$/, "");

          const url = URL.createObjectURL(blob);
          const link = document.createElement("a");

          link.href = url;
          link.download = `${name}.${extension}`;
          link.click();

          setTimeout(() => URL.revokeObjectURL(url), 1000);

          setStatus("Converted successfully.");
        },
        format,
        quality / 100,
      );
    };

    image.src = preview;
  };

  useSubmit(search, convert);

  return (
    <div className="cz-view">
      <Input
        type="file"
        accept="image/*"
        className="image-converter-hidden-input"
        id="image-converter-file"
        onChange={(event) => selectFile(event.target.files?.[0])}
      />

      <label
        htmlFor="image-converter-file"
        className={`image-converter-upload ${
          dragging ? "image-converter-dragging" : ""
        }`}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          selectFile(event.dataTransfer.files[0]);
        }}
      >
        {preview ? (
          <img
            className="image-converter-preview"
            src={preview}
            alt="Selected image"
            onLoad={(event) => {
              const image = event.currentTarget;

              setDimensions(`${image.naturalWidth} × ${image.naturalHeight}`);
            }}
          />
        ) : (
          <div className="image-converter-placeholder">
            <strong>Drop an image here</strong>
            <span>or click to browse your files</span>
          </div>
        )}
      </label>

      {file && (
        <Card className="image-converter-info">
          <div>
            <strong>{file.name}</strong>

            <span>
              {dimensions}
              {dimensions && " · "}
              {(file.size / 1024).toFixed(1)} KB
            </span>
          </div>

          <Button
            onClick={() => {
              setFile(null);
              setPreview("");
              setDimensions("");
              setStatus("");
            }}
          >
            Remove
          </Button>
        </Card>
      )}

      <Card className="image-converter-options">
        <label>
          Output format
          <Select
            value={format}
            onChange={(event) => setFormat(event.target.value)}
          >
            {["png", "jpeg", "webp", "avif"].map((type) => (
              <option key={type} value={`image/${type}`}>
                {type.toUpperCase()}
              </option>
            ))}
          </Select>
        </label>

        {format !== "image/png" && (
          <label>
            <span>Quality — {quality}%</span>

            <Input
              type="range"
              min="10"
              max="100"
              value={quality}
              onChange={(event) => setQuality(Number(event.target.value))}
            />
          </label>
        )}
      </Card>

      <Button variant="primary" disabled={!file} onClick={convert}>
        Convert and download
      </Button>

      {status && <small role="status">{status}</small>}
    </div>
  );
}
