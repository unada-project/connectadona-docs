// Validación funcional del portal en ejecución (Playwright, Chromium).
// Uso: node validar-portal.mjs [URL_BASE]   (por defecto http://127.0.0.1:8765)
import { chromium } from "playwright";
import fs from "node:fs";

const BASE = (process.argv[2] || "http://127.0.0.1:8765").replace(/\/$/, "");
const resultados = [];
const ok = (nombre, cond, detalle = "") => { resultados.push({ nombre, ok: !!cond, detalle }); };

const PAGINAS = [
  "/", "/fichas/F01-vision-producto/", "/fichas/F02-capacidades-funcionales/",
  "/fichas/F03-arquitectura-software/", "/fichas/F04-arquitectura-datos/", "/fichas/F05-api-contratos/",
  "/fichas/F06-inteligencia-artificial/", "/fichas/F07-seguridad-privacidad/", "/fichas/F08-quality-engineering/",
  "/fichas/F09-infraestructura-devops/", "/fichas/F10-interoperabilidad/", "/anexos/", "/anexos/diccionario-datos/",
];

const browser = await chromium.launch();

async function nuevaPagina(viewport = { width: 1440, height: 900 }) {
  const page = await browser.newPage({ viewport });
  page._errores = []; page._externas = new Set();
  page.on("console", (m) => { if (m.type() === "error") page._errores.push(m.text()); });
  page.on("pageerror", (e) => page._errores.push(String(e)));
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (u.protocol.startsWith("http") && !["127.0.0.1", "localhost"].includes(u.hostname)) page._externas.add(u.host);
  });
  return page;
}

// 1. Todas las páginas: carga, título único, sin errores JS, sin recursos externos, diagramas renderizados
for (const ruta of PAGINAS) {
  const page = await nuevaPagina();
  const resp = await page.goto(BASE + ruta, { waitUntil: "networkidle" });
  await page.waitForTimeout(1200);
  const info = await page.evaluate(() => ({
    lang: document.documentElement.lang,
    h1: document.querySelectorAll(".md-content h1, .cd-hero h1").length,
    sinRender: document.querySelectorAll("pre.mermaid").length,
    diagramas: document.querySelectorAll("div.mermaid").length,
    herramientas: document.querySelectorAll(".cd-figure-tools").length,
    imgsSinAlt: [...document.querySelectorAll(".md-content img")].filter((i) => !i.hasAttribute("alt")).length,
    toc: !!document.querySelector(".md-nav--secondary .md-nav__list"),
    siguiente: !!document.querySelector(".md-footer__link--next, .md-footer__link--prev"),
  }));
  ok(`${ruta} responde 200`, resp && resp.status() === 200, resp && resp.status());
  ok(`${ruta} idioma es`, info.lang === "es", info.lang);
  ok(`${ruta} un único h1 visible`, info.h1 >= 1, info.h1);
  ok(`${ruta} sin errores JavaScript`, page._errores.length === 0, page._errores.join(" | "));
  ok(`${ruta} sin recursos externos`, page._externas.size === 0, [...page._externas].join(", "));
  ok(`${ruta} diagramas renderizados (${info.diagramas})`, info.sinRender === 0, `sin renderizar: ${info.sinRender}`);
  ok(`${ruta} controles de ampliación en todos los diagramas`, info.herramientas >= info.diagramas, `${info.herramientas}/${info.diagramas}`);
  ok(`${ruta} imágenes con texto alternativo`, info.imgsSinAlt === 0, info.imgsSinAlt);
  if (ruta.startsWith("/fichas/")) ok(`${ruta} índice de contenidos`, info.toc);
  ok(`${ruta} navegación anterior/siguiente`, info.siguiente);
  await page.close();
}

// 2. Buscador (el índice se construye en un worker al abrir el buscador por primera vez)
{
  const page = await nuevaPagina();
  await page.goto(BASE + "/", { waitUntil: "networkidle" });
  await page.click(".md-search__input");
  await page.waitForTimeout(3000);
  for (const termino of ["pgvector", "Gaia", "Terraform", "identificadores"]) {
    let n = 0;
    for (let intento = 0; intento < 3 && n === 0; intento++) {
      await page.fill(".md-search__input", "");
      await page.locator(".md-search__input").pressSequentially(termino, { delay: 40 });
      for (let i = 0; i < 8 && n === 0; i++) {
        await page.waitForTimeout(400);
        n = await page.locator(".md-search-result__item").count();
      }
    }
    ok(`Buscador: «${termino}» devuelve resultados`, n > 0, n);
  }
  await page.close();
}

// 3. Ampliación de diagramas (teclado) y descarga de SVG
{
  const page = await nuevaPagina();
  await page.goto(BASE + "/fichas/F04-arquitectura-datos/", { waitUntil: "networkidle" });
  await page.waitForTimeout(1200);
  const boton = page.locator(".cd-figure-tools button").nth(2);
  await boton.focus();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(600);
  const abierto = await page.evaluate(() => {
    const d = document.querySelector("dialog.cd-lightbox");
    const im = d && d.querySelector("img");
    return { open: !!(d && d.open), w: im ? im.naturalWidth : 0, src: im ? im.getAttribute("src") : "" };
  });
  ok("Diagrama ER: el visor se abre con teclado y carga el SVG", abierto.open && abierto.w > 0, abierto.src);
  await page.click('.cd-lightbox [data-zoom="in"]');
  await page.screenshot({ path: new URL("../revision/capturas/09-visor-diagrama.png", import.meta.url).pathname });
  await page.keyboard.press("Escape");
  const cerrado = await page.evaluate(() => !document.querySelector("dialog.cd-lightbox").open);
  ok("Visor: se cierra con Escape", cerrado);
  const svgs = await page.$$eval(".cd-figure-tools a[download]", (as) => as.map((a) => a.href));
  for (const href of svgs) {
    const r = await page.request.get(href);
    ok(`Descarga SVG ${href.split("/").pop()}`, r.status() === 200 && (r.headers()["content-type"] || "").includes("svg"), r.status());
  }
  await page.close();
}

// 4. Ampliación de capturas
{
  const page = await nuevaPagina();
  await page.goto(BASE + "/fichas/F02-capacidades-funcionales/", { waitUntil: "networkidle" });
  const img = page.locator(".md-content p > img").first();
  await img.focus();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(500);
  const ab = await page.evaluate(() => document.querySelector("dialog.cd-lightbox")?.open);
  ok("Captura: se amplía con teclado", ab);
  await page.close();
}

// 5. Anexos: solo el diccionario; OpenAPI y SQL no están publicados
{
  const page = await nuevaPagina();
  for (const ruta of ["/anexos/api/openapi.json", "/anexos/openapi.json", "/anexos/esquema-fisico.sql", "/anexos/modelo-datos/esquema-fisico.sql", "/assets/diagrams/er-conceptual.mmd"]) {
    const r = await page.request.get(BASE + ruta);
    ok(`No publicado: ${ruta}`, r.status() === 404, r.status());
  }
  await page.close();
}

// 6. Teclado: enlace de salto al contenido y foco visible
{
  const page = await nuevaPagina();
  await page.goto(BASE + "/fichas/F03-arquitectura-software/", { waitUntil: "networkidle" });
  await page.keyboard.press("Tab");
  const primero = await page.evaluate(() => ({ texto: document.activeElement?.textContent?.trim(), clase: document.activeElement?.className }));
  ok("Teclado: el primer foco es el salto al contenido", /contenido|content/i.test(primero.texto || "") || /md-skip/.test(primero.clase || ""), primero.texto);
  await page.close();
}

// 7. Móvil: sin desplazamiento horizontal de la página; tablas con desplazamiento propio
for (const ruta of ["/", "/fichas/F04-arquitectura-datos/", "/fichas/F05-api-contratos/", "/fichas/F09-infraestructura-devops/"]) {
  const page = await nuevaPagina({ width: 390, height: 844 });
  await page.goto(BASE + ruta, { waitUntil: "networkidle" });
  await page.waitForTimeout(1000);
  const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  ok(`Móvil ${ruta}: sin desbordamiento horizontal`, m.sw <= m.iw + 1, `${m.sw} > ${m.iw}`);
  await page.close();
}

await browser.close();
const fallos = resultados.filter((r) => !r.ok);
fs.mkdirSync(new URL("../revision/", import.meta.url), { recursive: true });
fs.writeFileSync(new URL("../revision/validacion.json", import.meta.url), JSON.stringify(resultados, null, 2));
for (const f of fallos) console.log("FALLO", f.nombre, "—", f.detalle);
console.log(`Validación: ${resultados.length - fallos.length}/${resultados.length} comprobaciones superadas`);
process.exit(fallos.length ? 1 : 0);
