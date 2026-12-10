// Capturas reales del portal en ejecución (revisión visual).
// Uso: node capturas.mjs [URL_BASE] [DIRECTORIO]
import { chromium } from "playwright";
import fs from "node:fs";

const BASE = process.argv[2] || "http://127.0.0.1:8765";
const OUT = process.argv[3] || new URL("../revision/capturas/", import.meta.url).pathname;
fs.mkdirSync(OUT, { recursive: true });

const pages = [
  ["01-inicio", "/", { width: 1440, height: 900 }, true],
  ["02-arquitectura-software", "/fichas/F03-arquitectura-software/", { width: 1440, height: 900 }, false],
  ["03-modelo-de-datos", "/fichas/F04-arquitectura-datos/", { width: 1440, height: 900 }, false],
  ["04-inteligencia-artificial", "/fichas/F06-inteligencia-artificial/", { width: 1440, height: 900 }, false],
  ["05-quality-engineering", "/fichas/F08-quality-engineering/", { width: 1440, height: 900 }, false],
  ["06-interoperabilidad", "/fichas/F10-interoperabilidad/", { width: 1440, height: 900 }, false],
  ["07-movil-inicio", "/", { width: 390, height: 844 }, true],
  ["08-movil-modelo-de-datos", "/fichas/F04-arquitectura-datos/", { width: 390, height: 844 }, false],
];

const browser = await chromium.launch();
for (const [name, path, viewport, full] of pages) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: viewport.width < 500 ? 2 : 1 });
  await page.goto(BASE + path, { waitUntil: "networkidle" });
  await page.waitForTimeout(1500); // diagramas Mermaid
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: full });
  if (process.env.SCROLL) {
    const h = await page.evaluate(() => document.body.scrollHeight);
    for (let y = 900, i = 1; y < Math.min(h, 9000); y += 900, i++) {
      await page.evaluate((yy) => window.scrollTo(0, yy), y);
      await page.waitForTimeout(250);
      await page.screenshot({ path: `${OUT}/${name}-s${i}.png` });
    }
  }
  await page.close();
}
await browser.close();
console.log("Capturas en", OUT);
