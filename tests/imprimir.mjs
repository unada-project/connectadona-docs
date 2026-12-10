// PDF de prueba de las fichas con el motor de impresión de Chromium (evidencia interna de validación).
// Uso: node imprimir.mjs [URL_BASE] [DIRECTORIO] [ficha ...]
import { chromium } from "playwright";
import fs from "node:fs";

const BASE = process.argv[2] || "http://127.0.0.1:8765";
const OUT = process.argv[3] || new URL("../revision/pdf/", import.meta.url).pathname;
const fichas = process.argv.slice(4).length ? process.argv.slice(4)
  : ["F03-arquitectura-software", "F04-arquitectura-datos", "F06-inteligencia-artificial"];
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
for (const f of fichas) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(`${BASE}/fichas/${f}/`, { waitUntil: "networkidle" });
  // Las copias de impresión de los diagramas deben existir y estar cargadas.
  await page.waitForFunction(() => {
    const caps = document.querySelectorAll('p.cd-caption a[href*="/assets/diagrams/"]').length;
    const imgs = [...document.querySelectorAll(".cd-print-diagram img")];
    return imgs.length === caps && imgs.every((i) => i.complete && i.naturalWidth > 0);
  }, null, { timeout: 15000 });
  await page.waitForTimeout(800); // orientación de los diagramas anchos (lectura del viewBox)
  await page.emulateMedia({ media: "print" });
  const info = await page.evaluate(() => ({
    diagramas: document.querySelectorAll(".cd-print-diagram img").length,
    horizontales: document.querySelectorAll(".cd-print-diagram--horizontal").length,
    mermaidVisibles: [...document.querySelectorAll(".mermaid")].filter((m) => getComputedStyle(m).display !== "none").length,
    desbordes: [...document.querySelectorAll(".md-content *")].filter((e) => e.scrollWidth > document.querySelector(".md-content").clientWidth + 2 && getComputedStyle(e).display !== "none").length,
  }));
  await page.pdf({ path: `${OUT}/${f}.pdf`, preferCSSPageSize: true, printBackground: true });
  console.log(f, JSON.stringify(info));
  await page.close();
}
await browser.close();
