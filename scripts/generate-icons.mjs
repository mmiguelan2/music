import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright-core";

const CHROME_PATH = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const SVG_PATH = path.resolve(process.cwd(), "public/assets/icon.svg");
const OUT_DIR = path.resolve(process.cwd(), "public/assets");

async function main() {
  const svg = await fs.readFile(SVG_PATH, "utf8");
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ["--no-sandbox"],
  });

  try {
    const page = await browser.newPage();
    for (const size of [180, 192, 512]) {
      await page.setViewportSize({ width: size, height: size });
      await page.setContent(
        `<!doctype html><html><body style="margin:0;padding:0;background:#090909;overflow:hidden;">${svg.replace(
          "<svg ",
          `<svg width="${size}" height="${size}" `
        )}</body></html>`
      );
      await page.screenshot({
        path: path.join(OUT_DIR, `icon-${size}.png`),
        type: "png",
      });
      console.log(`Generated icon-${size}.png`);
    }
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error("Icon generation error:", err);
  process.exit(1);
});
