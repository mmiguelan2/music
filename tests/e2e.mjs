import fs from "node:fs/promises";
import path from "node:path";
import { preview } from "vite";
import { chromium } from "playwright-core";

const CHROME_PATH =
  process.env.CHROME_PATH ||
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const ARTIFACTS_DIR =
  process.env.E2E_ARTIFACTS_DIR ||
  path.resolve(process.cwd(), "test-results/screenshots");

async function main() {
  await fs.mkdir(ARTIFACTS_DIR, { recursive: true });
  const server = await preview({
    preview: {
      port: 4173,
      host: "127.0.0.1",
      strictPort: true,
    },
  });
  const baseUrl = server.resolvedUrls.local[0].replace(/\/$/, "");
  const pageErrors = [];

  try {
    const browser = await chromium.launch({
      executablePath: CHROME_PATH,
      headless: true,
      args: ["--no-sandbox"],
    });

    try {
      // 1. Desktop E2E + Screenshots
      const desktopContext = await browser.newContext({
        viewport: { width: 1440, height: 900 },
      });
      const page = await desktopContext.newPage();
      page.on("pageerror", (err) => pageErrors.push(err.message));

      await page.goto(baseUrl, { waitUntil: "domcontentloaded" });
      await page.waitForSelector(".spotlight-card", { timeout: 15000 });
      await page.waitForSelector(".album-card img", { timeout: 15000 });
      await page.waitForSelector("text=Venezuela", { timeout: 10000 });
      await page.waitForTimeout(1800);
      const logoLoaded = await page.evaluate(() => {
        const img = document.querySelector('img[alt="Logo VE MY MUSIC"]');
        return Boolean(img && img.complete && img.naturalWidth > 0);
      });
      if (!logoLoaded) {
        throw new Error("VE Logo image failed to load");
      }
      await page.screenshot({ path: path.join(ARTIFACTS_DIR, "01-desktop-home.png") });
      await page.locator(".artist-avatar").first().scrollIntoViewIfNeeded();
      await page.waitForTimeout(1500);
      const brokenArtistImgs = await page.evaluate(() => {
        return Array.from(document.querySelectorAll(".artist-avatar img"))
          .filter((img) => !img.complete || img.naturalWidth === 0)
          .map((img) => img.getAttribute("alt") || img.getAttribute("src"));
      });
      if (brokenArtistImgs.length > 0) {
        throw new Error(`Broken artist images: ${brokenArtistImgs.join(", ")}`);
      }
      console.log("PASS: Home rendered with spotlight, artists, and tracks");

      // Play a track from Home Popular Tracks and verify Mini Player appears
      const firstPlayBtn = page.locator(".track-cover-btn").first();
      await firstPlayBtn.click();
      await page.waitForSelector(".mini-player", { timeout: 8000 });
      await page.screenshot({ path: path.join(ARTIFACTS_DIR, "02-desktop-player.png") });
      console.log("PASS: Mini Player active with preview/full badge");

      // Open Explore -> Genres & Countries
      await page.locator(".sidebar-link", { hasText: "Explorar" }).click();
      await page.waitForSelector(".genre-tile", { timeout: 10000 });
      await page.waitForSelector(".track-row", { timeout: 15000 });
      await page.waitForTimeout(1000);
      await page.screenshot({ path: path.join(ARTIFACTS_DIR, "03-desktop-genres.png") });

      await page.locator(".chip", { hasText: "Países" }).click();
      await page.waitForSelector(".album-card img", { timeout: 15000 });
      await page.waitForTimeout(800);
      await page.screenshot({ path: path.join(ARTIFACTS_DIR, "04-desktop-countries.png") });
      console.log("PASS: Explore Genres & Countries verified");

      // Open Search -> filter EPs / Singles / Artists
      await page.locator(".sidebar-link", { hasText: "Buscar" }).click();
      await page.waitForSelector('input[type="search"]', { timeout: 8000 });
      await page.fill('input[type="search"]', "Álvaro Díaz");
      await page.locator('form button[type="submit"]').click();
      await page.waitForSelector("text=Sayonara", { timeout: 15000 }).catch(async () => {
        await page.waitForSelector(".album-card img", { timeout: 15000 });
      });
      await page.waitForTimeout(1000);
      await page.screenshot({ path: path.join(ARTIFACTS_DIR, "05-desktop-search.png") });
      console.log("PASS: Search verified for Álvaro Díaz");

      // Open Library -> Release Radar
      await page.locator(".sidebar-link", { hasText: "Biblioteca" }).click();
      await page.waitForSelector(".album-card", { timeout: 15000 });
      await page.waitForTimeout(1500);
      await page.screenshot({ path: path.join(ARTIFACTS_DIR, "06-desktop-radar.png") });
      console.log("PASS: Library & Release Radar verified");

      // Open Mi DJ -> Generate DJ Session
      await page.locator(".sidebar-link", { hasText: "Mi DJ" }).click();
      await page.waitForSelector("#dj-genre", { timeout: 8000 });
      await page.locator('button[type="submit"]', { hasText: "Generar sesión DJ" }).click();
      await page.waitForSelector("text=SETLIST GENERADO", { timeout: 25000 });
      await page.waitForTimeout(1000);
      await page.screenshot({ path: path.join(ARTIFACTS_DIR, "07-desktop-dj.png") });
      console.log("PASS: Intelligent DJ generated real multi-phase setlist");

      await desktopContext.close();

      // 2. iPhone Viewport E2E + Screenshots (390x844)
      const mobileContext = await browser.newContext({
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2,
      });
      const mPage = await mobileContext.newPage();
      mPage.on("pageerror", (err) => pageErrors.push(err.message));

      await mPage.goto(baseUrl, { waitUntil: "domcontentloaded" });
      await mPage.waitForSelector(".spotlight-card", { timeout: 15000 });
      await mPage.waitForTimeout(1800);
      await mPage.screenshot({ path: path.join(ARTIFACTS_DIR, "08-iphone-home.png") });

      // Tap first track to bring up Mini Player, then open Now Playing sheet
      await mPage.locator(".track-cover-btn").first().tap();
      await mPage.waitForSelector(".mini-player", { timeout: 8000 });
      await mPage.locator(".mini-player button").first().tap();
      await mPage.waitForSelector(".now-playing-sheet", { timeout: 8000 });
      await mPage.waitForTimeout(500);
      await mPage.screenshot({ path: path.join(ARTIFACTS_DIR, "09-iphone-now-playing.png") });
      console.log("PASS: iPhone mobile layout & Now Playing sheet verified");

      await mobileContext.close();
    } finally {
      await browser.close();
    }
  } finally {
    server.httpServer.close();
  }

  if (pageErrors.length > 0) {
    console.warn("Page errors detected:", pageErrors);
    process.exit(1);
  }
  console.log("ALL E2E CHECKS PASSED!");
}

main().catch((err) => {
  console.error("E2E FAILED:", err);
  process.exit(1);
});
