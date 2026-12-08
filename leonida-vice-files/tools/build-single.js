// Builds dist/leonida-vice-files.html: the whole app (styles, font, images, scripts, built-in
// content) in ONE file that opens straight from disk with no server and no network.
// Usage: node tools/build-single.js
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
const b64 = (p) => fs.readFileSync(path.join(root, p)).toString("base64");
const svgData = (p) => "data:image/svg+xml;base64," + b64(p);

let html = read("index.html");

let css = read("css/app.css")
  .replace('url("../fonts/anton.woff2")', `url("data:font/woff2;base64,${b64("fonts/anton.woff2")}")`)
  .replace('url("../icons/skyline.svg")', `url("${svgData("icons/skyline.svg")}")`)
  .replace('url("../icons/mapgrid.svg")', `url("${svgData("icons/mapgrid.svg")}")`);
if (/url\("\.\.\//.test(css)) throw new Error("Unresolved relative url() left in CSS");

html = html.replace('<link rel="stylesheet" href="css/app.css">', () => `<style>\n${css}\n</style>`);
html = html.replace('<link rel="manifest" href="manifest.webmanifest">\n', "");
html = html.replace('href="icons/icon.svg"', () => `href="${svgData("icons/icon.svg")}"`);
html = html.replace('<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">', () => `<link rel="apple-touch-icon" href="data:image/png;base64,${b64("icons/apple-touch-icon.png")}">`);

html = html.replace(/<script src="(js\/[^"]+)"><\/script>/g, (_, src) => {
  const code = read(src).replace(/<\/script/gi, "<\\/script");
  return `<script>\n/* ${src} */\n${code}\n</script>`;
});
if (/src="js\//.test(html) || /href="(css|icons)\//.test(html)) throw new Error("Unresolved local reference left in HTML");

// Stamp the service worker's cache name with a hash of everything it caches, so an
// installed copy of the PWA sees a new version whenever any app file changes.
const swPath = path.join(root, "sw.js");
let sw = fs.readFileSync(swPath, "utf8");
const assets = JSON.parse(sw.match(/var ASSETS = (\[[\s\S]*?\]);/)[1].replace(/'/g, '"'));
const hash = require("crypto").createHash("sha256");
for (const a of assets) if (a !== "./") hash.update(fs.readFileSync(path.join(root, a)));
hash.update(sw.replace(/var CACHE = "[^"]*";/, "")); // the worker's own code counts too
const version = "lvf-" + hash.digest("hex").slice(0, 10);
sw = sw.replace(/var CACHE = "[^"]*";/, `var CACHE = "${version}";`);
fs.writeFileSync(swPath, sw);
console.log("service worker cache", version);

fs.mkdirSync(path.join(root, "dist"), { recursive: true });
const out = path.join(root, "dist", "leonida-vice-files.html");
fs.writeFileSync(out, html);
console.log("wrote", path.relative(root, out), (fs.statSync(out).size / 1024).toFixed(0) + " KB");
