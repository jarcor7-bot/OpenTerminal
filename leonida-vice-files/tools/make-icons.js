// Renders icons/icon.svg to the PNG sizes the web manifest needs.
// Usage: node tools/make-icons.js   (needs Playwright + Chromium)
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const svg = fs.readFileSync(path.join(root, "icons/icon.svg"), "utf8");
const font = fs.readFileSync(path.join(root, "fonts/anton.woff2")).toString("base64");

function page(size, pad, bg) {
  return `<!DOCTYPE html><html><head><style>
    @font-face { font-family: Anton; src: url(data:font/woff2;base64,${font}) format("woff2"); }
    html, body { margin: 0; background: ${bg}; }
    .w { width: ${size}px; height: ${size}px; display: grid; place-items: center; }
    .w svg { width: ${size - pad * 2}px; height: ${size - pad * 2}px; }
  </style></head><body><div class="w">${svg}</div></body></html>`;
}

(async () => {
  const browser = await chromium.launch();
  const p = await browser.newPage({ deviceScaleFactor: 1 });
  const jobs = [
    ["icon-192.png", 192, 0, "transparent"],
    ["icon-512.png", 512, 0, "transparent"],
    ["icon-512-maskable.png", 512, 52, "#1a0f2a"],
    // iOS fills transparent home-screen icons with black and rounds the corners itself,
    // so the apple-touch-icon is opaque and edge to edge.
    ["apple-touch-icon.png", 180, 0, "#1a0f2a"]
  ];
  for (const [name, size, pad, bg] of jobs) {
    await p.setViewportSize({ width: size, height: size });
    await p.setContent(page(size, pad, bg));
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: path.join(root, "icons", name), omitBackground: bg === "transparent", clip: { x: 0, y: 0, width: size, height: size } });
    console.log("wrote", name);
  }
  await browser.close();
})();
