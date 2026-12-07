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
html = html.replace('<link rel="apple-touch-icon" href="icons/icon-192.png">', () => `<link rel="apple-touch-icon" href="data:image/png;base64,${b64("icons/icon-192.png")}">`);

html = html.replace(/<script src="(js\/[^"]+)"><\/script>/g, (_, src) => {
  const code = read(src).replace(/<\/script/gi, "<\\/script");
  return `<script>\n/* ${src} */\n${code}\n</script>`;
});
if (/src="js\//.test(html) || /href="(css|icons)\//.test(html)) throw new Error("Unresolved local reference left in HTML");

fs.mkdirSync(path.join(root, "dist"), { recursive: true });
const out = path.join(root, "dist", "leonida-vice-files.html");
fs.writeFileSync(out, html);
console.log("wrote", path.relative(root, out), (fs.statSync(out).size / 1024).toFixed(0) + " KB");
