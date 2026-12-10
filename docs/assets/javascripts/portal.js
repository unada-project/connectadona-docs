/* ConnectaDona · Portal de documentación técnica
   - Pies de figura: estilo propio para los párrafos «Figura N. …».
   - Capturas: ampliación en un visor.
   - Diagramas Mermaid: botones «Ampliar» y «Descargar SVG», que usan el SVG pregenerado
     del mismo diagrama (assets/diagrams/<nombre>.svg, citado en el pie de la figura).
   - Impresión: «Imprimir / Guardar PDF» abre el diálogo nativo del navegador. Para el papel, cada
     diagrama se imprime con su SVG pregenerado, ya completo, en lugar del render asíncrono de Mermaid.
   Sin dependencias externas. */
(function () {
  "use strict";

  var dialog, stage, img, title, download, scale = 1, natural = { w: 0, h: 0 };

  function buildDialog() {
    if (dialog) return;
    dialog = document.createElement("dialog");
    dialog.className = "cd-lightbox";
    dialog.setAttribute("aria-label", "Vista ampliada");
    dialog.innerHTML =
      '<div class="cd-lightbox__bar">' +
      '<span class="cd-lightbox__title"></span>' +
      '<button type="button" data-zoom="out" aria-label="Reducir">−</button>' +
      '<button type="button" data-zoom="fit">Ajustar</button>' +
      '<button type="button" data-zoom="in" aria-label="Ampliar">+</button>' +
      '<a class="cd-lightbox__download" download>Descargar</a>' +
      '<button type="button" data-close>Cerrar</button>' +
      "</div>" +
      '<div class="cd-lightbox__stage"><img alt=""></div>';
    document.body.appendChild(dialog);
    stage = dialog.querySelector(".cd-lightbox__stage");
    img = dialog.querySelector("img");
    title = dialog.querySelector(".cd-lightbox__title");
    download = dialog.querySelector(".cd-lightbox__download");
    dialog.addEventListener("click", function (e) {
      var t = e.target;
      if (t === dialog) dialog.close();
      if (t.hasAttribute("data-close")) dialog.close();
      var z = t.getAttribute("data-zoom");
      if (z === "in") setScale(scale * 1.25);
      if (z === "out") setScale(scale / 1.25);
      if (z === "fit") fit();
    });
    img.addEventListener("load", function () {
      if (!img.dataset.svg) {
        natural = { w: img.naturalWidth || 1200, h: img.naturalHeight || 800 };
        fit();
      }
    });
  }

  function setScale(s) {
    scale = Math.max(0.2, Math.min(s, 6));
    img.style.width = Math.round(natural.w * scale) + "px";
  }

  function fit() {
    var w = stage.clientWidth - 32, h = stage.clientHeight - 32;
    var s = Math.min(w / natural.w, h / natural.h, 3);
    if (window.innerWidth < 720 && img.dataset.svg) s = Math.max(s, Math.min(1, (w * 2) / natural.w));
    setScale(s);
  }

  function open(src, label, isSvg) {
    buildDialog();
    title.textContent = label || "";
    img.alt = label || "";
    download.href = src;
    download.textContent = isSvg ? "Descargar SVG" : "Descargar imagen";
    dialog.showModal();
    dialog.querySelector("[data-close]").focus();
    if (isSvg) {
      // Los SVG de Mermaid no declaran un tamaño intrínseco: se toma del viewBox.
      img.dataset.svg = "1";
      fetch(src).then(function (r) { return r.text(); }).then(function (t) {
        var m = /viewBox="\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/.exec(t);
        natural = m ? { w: parseFloat(m[1]), h: parseFloat(m[2]) } : { w: 1600, h: 1000 };
        img.src = src;
        fit();
      });
    } else {
      delete img.dataset.svg;
      img.src = src;
      if (img.complete && img.naturalWidth) { natural = { w: img.naturalWidth, h: img.naturalHeight }; fit(); }
    }
  }

  function captionText(p) {
    return p ? p.textContent.replace(/\s*\(SVG\)\.?\s*$/, "").replace(/\s+/g, " ").trim() : "";
  }

  function enhance() {
    var root = document.querySelector(".md-content .md-typeset");
    if (!root) return;

    // Pies de figura
    root.querySelectorAll("p").forEach(function (p) {
      var first = p.firstElementChild;
      if (first && first.tagName === "EM" && /^Figura \d+\./.test(p.textContent.trim())) {
        p.classList.add("cd-caption");
      }
    });

    // Capturas
    root.querySelectorAll("p > img").forEach(function (im) {
      if (im.dataset.cdZoom) return;
      im.dataset.cdZoom = "1";
      im.setAttribute("tabindex", "0");
      im.setAttribute("role", "button");
      im.setAttribute("aria-label", "Ampliar captura: " + (im.alt || ""));
      var cap = im.parentElement.nextElementSibling;
      var label = cap && cap.classList.contains("cd-caption") ? captionText(cap) : im.alt;
      var go = function () { open(im.currentSrc || im.src, label, false); };
      im.addEventListener("click", go);
      im.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
    });

    // Diagramas: el bloque Mermaid va seguido del pie con el enlace a su SVG
    root.querySelectorAll("pre.mermaid, div.mermaid").forEach(function (block) {
      if (block.dataset.cdZoom) return;
      var cap = block.nextElementSibling;
      while (cap && !(cap.tagName === "P")) cap = cap.nextElementSibling;
      var link = cap && cap.querySelector('a[href$=".svg"]');
      if (!link) return;
      block.dataset.cdZoom = "1";
      var src = link.href, label = captionText(cap);
      // Material sustituye el bloque original por el diagrama: la barra se crea una sola vez por figura.
      if (!cap.dataset.cdTools) {
        cap.dataset.cdTools = "1";
        var tools = document.createElement("div");
        tools.className = "cd-figure-tools";
        tools.innerHTML = '<button type="button">Ampliar diagrama</button><a download>Descargar SVG</a>';
        tools.querySelector("a").href = src;
        tools.querySelector("button").addEventListener("click", function () { open(src, label, true); });
        block.parentNode.insertBefore(tools, block);
      }
      block.setAttribute("title", "Pulsa para ampliar");
      block.addEventListener("click", function () { open(src, label, true); });
    });
  }

  // Impresión: copia de cada diagrama con su SVG pregenerado, visible solo en papel.
  function preparePrint() {
    var root = document.querySelector(".md-content .md-typeset");
    if (!root) return;
    root.querySelectorAll("p.cd-caption").forEach(function (cap) {
      if (cap.dataset.cdPrintCopy) return;
      var link = cap.querySelector('a[href$=".svg"]');
      if (!link || !/\/assets\/diagrams\//.test(link.getAttribute("href"))) return;
      cap.dataset.cdPrintCopy = "1";
      var fig = document.createElement("div");
      fig.className = "cd-print-diagram";
      fig.setAttribute("aria-hidden", "true");
      var im = document.createElement("img");
      im.alt = "";
      im.loading = "eager";
      im.decoding = "sync";
      im.src = link.href;
      fig.appendChild(im);
      cap.parentNode.insertBefore(fig, cap);
      printLayout.push(orient(fig, link.href));
    });
  }

  // Diagramas muy anchos: página horizontal si en vertical el texto quedaría demasiado pequeño.
  // Área útil aproximada del A4 con los márgenes del portal, en píxeles CSS (96 ppp).
  var printLayout = [];
  function orient(fig, src) {
    return fetch(src).then(function (r) { return r.text(); }).then(function (t) {
      var m = /viewBox="\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/.exec(t);
      if (!m) return;
      var w = parseFloat(m[1]), h = parseFloat(m[2]);
      var vertical = Math.min(1, 680 / w, 850 / h);
      var horizontal = Math.min(1, 1000 / w, 510 / h);
      if (vertical < 0.45 && horizontal >= vertical * 1.25) {
        fig.classList.add("cd-print-diagram--horizontal");
        // Tamaño exacto en milímetros dentro del área apaisada (265 × 135 mm), sin huecos.
        var hMm = Math.min(135, 265 * h / w);
        fig.style.setProperty("--cd-print-w", (hMm * w / h).toFixed(1) + "mm");
        fig.style.setProperty("--cd-print-h", hMm.toFixed(1) + "mm");
        var cap = fig.nextElementSibling;
        if (cap) cap.classList.add("cd-print-horizontal");
        // El párrafo que presenta el diagrama, y su título si lo precede, pasan con él a la página horizontal.
        var prev = fig.previousElementSibling;
        while (prev && (prev.classList.contains("cd-figure-tools") || prev.classList.contains("mermaid"))) prev = prev.previousElementSibling;
        if (prev && prev.tagName === "P" && !prev.classList.contains("cd-caption")) {
          prev.classList.add("cd-print-horizontal");
          var h = prev.previousElementSibling;
          if (h && /^H[2-4]$/.test(h.tagName)) h.classList.add("cd-print-horizontal");
        }
      }
    }).catch(function () {});
  }

  function printWhenReady() {
    preparePrint();
    var imgs = Array.prototype.slice.call(document.querySelectorAll(".md-content img"));
    var waits = imgs.map(function (im) {
      if (im.complete && im.naturalWidth) return Promise.resolve();
      return new Promise(function (ok) {
        im.addEventListener("load", ok, { once: true });
        im.addEventListener("error", ok, { once: true });
      });
    });
    var timeout = new Promise(function (ok) { setTimeout(ok, 4000); });
    Promise.race([Promise.all(waits.concat(printLayout)), timeout]).then(function () { window.print(); });
  }

  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-cd-print]");
    if (b) { e.preventDefault(); printWhenReady(); }
  });
  window.addEventListener("beforeprint", preparePrint);

  function run() {
    enhance();
    preparePrint();
    // Material sustituye cada bloque Mermaid por su diagrama de forma asíncrona.
    var root = document.querySelector(".md-content");
    if (root && "MutationObserver" in window) {
      var obs = new MutationObserver(function () { enhance(); });
      obs.observe(root, { childList: true, subtree: true });
      setTimeout(function () { obs.disconnect(); }, 15000);
    }
  }

  if (typeof document$ !== "undefined") document$.subscribe(run);
  else document.addEventListener("DOMContentLoaded", run);
})();
