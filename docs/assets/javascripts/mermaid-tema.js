/* Tema de los diagramas Mermaid del portal: el mismo que generó los SVG de assets/diagrams
   (scripts/tema-mermaid.json). Material llama a mermaid.initialize con su propio tema; aquí se
   sustituye por el de la documentación para que el diagrama integrado y su SVG coincidan. */
(function () {
  if (typeof mermaid === "undefined") return;
  var tema = {
  "theme": "base",
  "themeVariables": {
    "fontFamily": "Helvetica Neue, Helvetica, Arial, sans-serif",
    "fontSize": "15px",
    "background": "#ffffff",
    "textColor": "#2e2230",
    "lineColor": "#7a6e7b",
    "primaryColor": "#f6eff6",
    "primaryBorderColor": "#6b2a6a",
    "primaryTextColor": "#2e2230",
    "secondaryColor": "#e8f4f2",
    "secondaryBorderColor": "#0f766e",
    "secondaryTextColor": "#12302d",
    "tertiaryColor": "#fbf9fb",
    "tertiaryBorderColor": "#d9cbd8",
    "tertiaryTextColor": "#2e2230",
    "clusterBkg": "#fbf8fb",
    "clusterBorder": "#d9cbd8",
    "edgeLabelBackground": "#ffffff",
    "titleColor": "#3a1239",
    "noteBkgColor": "#fff8e6",
    "noteBorderColor": "#c9a227",
    "noteTextColor": "#2e2230",
    "actorBkg": "#f6eff6",
    "actorBorder": "#6b2a6a",
    "actorTextColor": "#2e2230",
    "actorLineColor": "#c7b8c6",
    "signalColor": "#4a3f4b",
    "signalTextColor": "#2e2230",
    "labelBoxBkgColor": "#f6eff6",
    "labelBoxBorderColor": "#6b2a6a",
    "labelTextColor": "#2e2230",
    "loopTextColor": "#2e2230",
    "activationBkgColor": "#ecdcec",
    "activationBorderColor": "#6b2a6a",
    "sequenceNumberColor": "#ffffff",
    "attributeBackgroundColorOdd": "#ffffff",
    "attributeBackgroundColorEven": "#faf6fa",
    "cScale0": "#6b2a6a",
    "cScaleLabel0": "#ffffff",
    "cScale1": "#0f766e",
    "cScaleLabel1": "#ffffff",
    "cScale2": "#8e4a8d",
    "cScaleLabel2": "#ffffff",
    "cScale3": "#3d8f86",
    "cScaleLabel3": "#ffffff",
    "cScale4": "#a86aa7",
    "cScaleLabel4": "#ffffff",
    "cScale5": "#5a5560",
    "cScaleLabel5": "#ffffff"
  },
  "flowchart": {
    "curve": "basis",
    "padding": 18,
    "nodeSpacing": 40,
    "rankSpacing": 55,
    "htmlLabels": true,
    "wrappingWidth": 340
  },
  "sequence": {
    "mirrorActors": false,
    "actorMargin": 70,
    "messageFontSize": 14,
    "noteFontSize": 14
  },
  "er": {
    "fontSize": 14,
    "entityPadding": 14
  }
};
  var original = mermaid.initialize.bind(mermaid);
  mermaid.initialize = function (config) {
    var base = Object.assign({}, config || {});
    delete base.themeCSS;
    original(Object.assign(base, tema, { startOnLoad: false, securityLevel: "strict" }));
  };
})();
