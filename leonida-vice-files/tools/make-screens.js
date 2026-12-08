// Renders the screenshots the web manifest offers in Chrome/Edge install dialogs.
// Usage: node tools/make-screens.js   (needs Playwright + Chromium)
// Uses a throwaway browser profile with a few sample ticks; nothing is read from your own data.
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const out = path.join(root, "icons", "screens");
fs.mkdirSync(out, { recursive: true });
const url = "file://" + path.join(root, "index.html");

async function seed(page) {
  await page.evaluate(() => {
    const s = LVF.store, d = s.data;
    const col = (id) => d.collections.filter((c) => c.id === id)[0].items;
    col("cards").slice(0, 64).forEach((it) => s.setDone(it.id, true));
    col("missions").slice(0, 22).forEach((it) => s.setDone(it.id, true));
    col("flamingos").slice(0, 31).forEach((it) => s.setDone(it.id, true));
    col("stunts").slice(0, 118).forEach((it) => s.setDone(it.id, true));
    col("robberies").slice(0, 12).forEach((it) => s.setDone(it.id, true));
    col("weapons").slice(0, 27).forEach((it) => s.setDone(it.id, true));
    s.save(true);
  });
}

(async () => {
  const browser = await chromium.launch();
  const shots = [
    ["phone-home.jpg", { width: 390, height: 844 }, 2, "home"],
    ["phone-cards.jpg", { width: 390, height: 844 }, 2, "col/cards"],
    ["desktop-home.jpg", { width: 1440, height: 900 }, 1, "home"]
  ];
  for (const [name, viewport, scale, route] of shots) {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: scale, colorScheme: "dark" });
    const page = await ctx.newPage();
    await page.goto(url + "#/home");
    await page.waitForSelector(".hero");
    await seed(page);
    await page.goto(url + "#/" + route);
    await page.reload();
    await page.waitForSelector(route === "home" ? ".hero" : "#view h1, #view .item, #view article");
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(out, name), type: "jpeg", quality: 78 });
    console.log("wrote icons/screens/" + name);
    await ctx.close();
  }
  await browser.close();
})();
