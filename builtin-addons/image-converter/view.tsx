import React, { useEffect, useState } from "react";
import type { AddonViewProps } from "command-z-addon";
import {
  Button,
  EmptyState,
  Input,
  Select,
  useSubmit,
} from "command-z-addon/ui";
import "./style.css";

export default function View({ search }: AddonViewProps) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [format, setFormat] = useState("image/webp");
  const [quality, setQuality] = useState(90);
  const [status, setStatus] = useState("");

  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  const convert = () => {
    if (!preview) return;
    const image = new Image();
    image.onerror = () => setStatus("Could not decode the selected image.");
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext("2d")!;
      if (format === "image/jpeg") {
        context.fillStyle = "#fff";
        context.fillRect(0, 0, canvas.width, canvas.height);
      }
      context.drawImage(image, 0, 0);
      canvas.toBlob(
        (blob) => {
          if (!blob || blob.type !== format)
            return setStatus("This output format is not supported.");
          const link = document.createElement("a");
          link.href = URL.createObjectURL(blob);
          link.download = `converted.${format.split("/")[1].replace("jpeg", "jpg")}`;
          link.click();
          setTimeout(() => URL.revokeObjectURL(link.href), 1000);
          setStatus("Converted.");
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
        onChange={(event) => {
          const next = event.target.files?.[0];
          if (!next) return;
          setFile(next);
          setPreview(URL.createObjectURL(next));
          setStatus("");
        }}
      />
      {preview ? (
        <img className="image-preview" src={preview} alt="Selected image" />
      ) : (
        <EmptyState>Choose an image</EmptyState>
      )}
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
      <label>
        Quality {quality}%{" "}
        <Input
          type="range"
          min="10"
          max="100"
          value={quality}
          onChange={(event) => setQuality(Number(event.target.value))}
        />
      </label>
      <Button variant="primary" disabled={!file} onClick={convert}>
        Convert and download
      </Button>
      {status && <small role="status">{status}</small>}
    </div>
  );
}
