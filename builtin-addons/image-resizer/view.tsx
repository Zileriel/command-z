import React, { useEffect, useState } from "react";
import type { AddonViewProps } from "command-z-addon";
import {
  Button,
  Checkbox,
  EmptyState,
  Input,
  Row,
  Select,
  useSubmit,
} from "command-z-addon/ui";
import "./style.css";

const presets = ["1280x720", "1920x1080", "1080x1080", "1080x1350"];

export default function View({ search }: AddonViewProps) {
  const [preview, setPreview] = useState("");
  const [ratio, setRatio] = useState(4 / 3);
  const [width, setWidth] = useState(800);
  const [height, setHeight] = useState(600);
  const [locked, setLocked] = useState(true);
  const [format, setFormat] = useState("image/png");
  const [quality, setQuality] = useState(92);
  const [status, setStatus] = useState("");

  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  const size = (w: number, h: number) => {
    setWidth(w);
    setHeight(h);
  };
  useEffect(() => {
    const match = search.value.trim().match(/^(\d+)\s*[x×]\s*(\d+)$/i);
    if (match) {
      setLocked(false);
      size(Number(match[1]), Number(match[2]));
    }
  }, [search.value]);

  const select = (file?: File) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    setStatus("");
    const image = new Image();
    image.onload = () => {
      setRatio(image.naturalWidth / image.naturalHeight);
      size(image.naturalWidth, image.naturalHeight);
    };
    image.onerror = () => setStatus("This image could not be opened.");
    image.src = url;
  };

  const resize = () => {
    if (!preview) return;
    if (
      ![width, height].every(
        (value) => Number.isInteger(value) && value >= 1 && value <= 8192,
      )
    )
      return setStatus("Enter dimensions between 1 and 8192 pixels.");
    const image = new Image();
    image.onerror = () => setStatus("Could not decode the selected image.");
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d")!;
      if (format === "image/jpeg") {
        context.fillStyle = "#fff";
        context.fillRect(0, 0, width, height);
      }
      context.drawImage(image, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob || blob.type !== format) {
            setStatus("This output format is not supported.");
            return;
          }
          const link = document.createElement("a");
          link.href = URL.createObjectURL(blob);
          link.download = `resized.${format.split("/")[1].replace("jpeg", "jpg")}`;
          link.click();
          setTimeout(() => URL.revokeObjectURL(link.href), 1000);
          setStatus(`Exported ${width} × ${height}.`);
        },
        format,
        quality / 100,
      );
    };
    image.src = preview;
  };
  useSubmit(search, resize);

  return (
    <div className="cz-view">
      <Input
        type="file"
        accept="image/*"
        onChange={(event) => select(event.target.files?.[0])}
      />
      {preview ? (
        <div className="image-resizer-preview">
          <img src={preview} alt="Selected image" />

          <span>
            {width} × {height} px
          </span>
        </div>
      ) : (
        <EmptyState>Choose an image to resize</EmptyState>
      )}
      <div className="image-resizer-dimensions">
        <label>
          Width
          <Input
            type="number"
            min="1"
            max="8192"
            value={width}
            onChange={(event) => {
              const w = Number(event.target.value);

              size(w, locked ? Math.round(w / ratio) : height);
            }}
          />
        </label>

        <span>×</span>

        <label>
          Height
          <Input
            type="number"
            min="1"
            max="8192"
            value={height}
            onChange={(event) => {
              const h = Number(event.target.value);

              size(locked ? Math.round(h * ratio) : width, h);
            }}
          />
        </label>

        <Checkbox
          label="Lock ratio"
          checked={locked}
          onChange={(event) => setLocked(event.target.checked)}
        />
      </div>
      <Row>
        <Select
          value=""
          onChange={(event) => {
            const [w, h] = event.target.value.split("x").map(Number);
            setLocked(false);
            size(w, h);
          }}
        >
          <option value="" disabled>
            Preset…
          </option>
          {presets.map((preset) => (
            <option key={preset}>{preset}</option>
          ))}
        </Select>
        <Select
          value={format}
          onChange={(event) => setFormat(event.target.value)}
        >
          {["png", "jpeg", "webp"].map((type) => (
            <option key={type} value={`image/${type}`}>
              {type.toUpperCase()}
            </option>
          ))}
        </Select>
      </Row>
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
      <Button variant="primary" disabled={!preview} onClick={resize}>
        Resize and download
      </Button>
      {status && <small role="status">{status}</small>}
    </div>
  );
}
