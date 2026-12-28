import { BrowserWindow, desktopCapturer, screen, type Display } from "electron";

const PAGE = `<!doctype html><style>
html,body{margin:0;overflow:hidden;cursor:crosshair;user-select:none}
#shot{display:block;width:100vw;height:100vh}
#loupe{position:fixed;display:none;pointer-events:none;border:2px solid #fff;
border-radius:8px;overflow:hidden;background:#111;color:#fff;
box-shadow:0 4px 20px #0008;font:600 13px monospace;text-align:center}
#zoom{display:block}#hex{padding:5px}
</style><canvas id="shot"></canvas>
<div id="loupe"><canvas id="zoom" width="132" height="132"></canvas><div id="hex"></div></div>
<script>
const shot = document.getElementById("shot");
const ctx = shot.getContext("2d", { willReadFrequently: true });
const loupe = document.getElementById("loupe");
const zoom = document.getElementById("zoom").getContext("2d");
function load(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      shot.width = image.width;
      shot.height = image.height;
      ctx.drawImage(image, 0, 0);
      resolve();
    };
    image.onerror = reject;
    image.src = url;
  });
}
function at(event) {
  const x = Math.min(shot.width - 1, Math.floor(event.clientX * shot.width / innerWidth));
  const y = Math.min(shot.height - 1, Math.floor(event.clientY * shot.height / innerHeight));
  const data = ctx.getImageData(x, y, 1, 1).data;
  const hex = "#" + [0, 1, 2].map((i) => data[i].toString(16).padStart(2, "0")).join("");
  return { x, y, hex };
}
function pick() {
  return new Promise((resolve) => {
    addEventListener("mousemove", (event) => {
      const { x, y, hex } = at(event);
      zoom.imageSmoothingEnabled = false;
      zoom.clearRect(0, 0, 132, 132);
      zoom.drawImage(shot, x - 5, y - 5, 11, 11, 0, 0, 132, 132);
      zoom.strokeStyle = "#fff";
      zoom.strokeRect(60, 60, 12, 12);
      document.getElementById("hex").textContent = hex.toUpperCase();
      loupe.style.display = "block";
      const left = event.clientX + 160 > innerWidth ? event.clientX - 154 : event.clientX + 20;
      const top = event.clientY + 190 > innerHeight ? event.clientY - 184 : event.clientY + 20;
      loupe.style.left = left + "px";
      loupe.style.top = top + "px";
    });
    addEventListener("mouseleave", () => (loupe.style.display = "none"));
    addEventListener("mousedown", (event) => resolve(event.button === 0 ? at(event).hex : null));
    addEventListener("keydown", (event) => event.key === "Escape" && resolve(null));
  });
}
</script>`;

async function capture(display: Display): Promise<string> {
  const sources = await desktopCapturer.getSources({
    types: ["screen"],
    thumbnailSize: {
      width: Math.round(display.size.width * display.scaleFactor),
      height: Math.round(display.size.height * display.scaleFactor),
    },
  });
  const index = screen.getAllDisplays().findIndex((d) => d.id === display.id);
  const source =
    sources.find((s) => s.display_id === String(display.id)) ?? sources[index];
  if (!source || source.thumbnail.isEmpty())
    throw new Error("Could not capture the screen. Check screen permissions.");
  return source.thumbnail.toDataURL();
}

export async function pickScreenColor(): Promise<string | null> {
  const displays = screen.getAllDisplays();
  const shots: string[] = [];
  for (const display of displays) shots.push(await capture(display));

  const windows: BrowserWindow[] = [];
  try {
    for (const [i, display] of displays.entries()) {
      const overlay = new BrowserWindow({
        ...display.bounds,
        show: false,
        frame: false,
        thickFrame: false,
        resizable: false,
        movable: false,
        skipTaskbar: true,
        hasShadow: false,
        enableLargerThanScreen: true,
      });
      windows.push(overlay);
      overlay.setAlwaysOnTop(true, "screen-saver");
      await overlay.loadURL(
        `data:text/html;charset=utf-8,${encodeURIComponent(PAGE)}`,
      );
      await overlay.webContents.executeJavaScript(
        `load(${JSON.stringify(shots[i])})`,
      );
    }

    const picked = new Promise<string | null>((resolve) => {
      for (const overlay of windows) {
        overlay.once("closed", () => resolve(null));
        overlay.webContents
          .executeJavaScript("pick()")
          .then(resolve, () => resolve(null));
      }
    });
    windows.forEach((overlay, i) => {
      overlay.show();
      overlay.setBounds(displays[i].bounds);
    });
    const cursor = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
    windows[displays.findIndex((d) => d.id === cursor.id)]?.focus();
    return await picked;
  } finally {
    for (const overlay of windows)
      if (!overlay.isDestroyed()) overlay.destroy();
  }
}
