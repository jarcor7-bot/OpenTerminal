/* Copies the web app into desktop/app so electron-builder can bundle it. Run from desktop/. */
const fs = require("fs");
const path = require("path");

const src = path.join(__dirname, "..");
const out = path.join(__dirname, "app");
const PARTS = ["index.html", "manifest.webmanifest", "css", "js", "fonts", "icons", "art"];

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
for (const p of PARTS) fs.cpSync(path.join(src, p), path.join(out, p), { recursive: true });
fs.rmSync(path.join(out, "icons", "screens"), { recursive: true, force: true }); // README screenshots
fs.mkdirSync(path.join(__dirname, "build"), { recursive: true });
fs.copyFileSync(path.join(src, "icons", "icon-512.png"), path.join(__dirname, "build", "icon.png"));
let n = 0;
(function count(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) f.isDirectory() ? count(path.join(d, f.name)) : n++; })(out);
console.log(`copied ${n} files into desktop/app`);
