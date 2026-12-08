const waitForRuntime = async () => {
  const started = Date.now();
  while ((!window.React || !window.ReactDOM || !window.Babel) && Date.now() - started < 15000) {
    await new Promise(resolve => setTimeout(resolve, 30));
  }
  if (!window.React || !window.ReactDOM || !window.Babel) {
    throw new Error("React / ReactDOM / Babel runtime did not become available");
  }
};

const compileComponent = async (path, name, hooks, ogl = null) => {
  const response = await fetch(path, { cache: "no-cache" });
  if (!response.ok) throw new Error("Unable to load " + name + " source (" + response.status + ")");
  let source = await response.text();
  source = source
    .replace(/^\s*['"]use client['"];?\s*/m, "")
    .replace(/^\s*import\s+[^;]+;\s*$/gm, "")
    .replace(new RegExp("export default " + name + ";?"), "");
  const compiled = window.Babel.transform(source, { presets: ["react"], sourceType: "script" }).code;
  const oglBindings = ogl
    ? "const {Renderer,Program,Mesh,Triangle,RenderTarget,Texture}=OGL;\n"
    : "";
  const executable = "const {" + hooks.join(",") + "}=React;\n" + oglBindings + compiled + "\nreturn " + name + ";";
  return new Function("React", "OGL", executable)(window.React, ogl || {});
};

const mount = (root, Component, props) => {
  if (!root) throw new Error("Hero mount point is missing");
  const reactRoot = window.ReactDOM.createRoot(root);
  reactRoot.render(window.React.createElement(Component, props));
  return reactRoot;
};

(async () => {
  try {
    await waitForRuntime();
  } catch (error) {
    console.error("Hero effects runtime failed:", error);
    return;
  }

  try {
    const TechText = await compileComponent("./js/components/TechText.jsx", "TechText", ["useEffect", "useRef"]);
    mount(document.getElementById("hero-title-root"), TechText, {
      text: "遊戲庫",
      fontFamily: "'Space Grotesk','Noto Sans TC',sans-serif",
      fontWeight: 800,
      fontSize: 138,
      letterSpacing: -0.055,
      color: "#f1f5fb",
      accentColor: "#b9d0f4",
      align: "left",
      reach: 150,
      softness: 0.72,
      dashLength: 5,
      dashGap: 3,
      strokeWidth: 1.5,
      lineStyle: "dashed",
      reveal: "area",
      specks: 9,
      selection: false,
      labels: false,
      draggable: false,
      bounce: 0.36,
      sweep: true,
      speed: 0.42,
      clickKick: true,
      intro: "none",
      guides: false
    });
    console.info("Tech Text mounted");
  } catch (error) {
    console.error("Tech Text failed to load:", error);
  }

  try {
    const OGL = await import("https://esm.sh/ogl@1.0.11");
    const PatternWaves = await compileComponent(
      "./js/components/PatternWaves.jsx",
      "PatternWaves",
      ["useEffect", "useMemo", "useRef"],
      OGL
    );
    mount(document.getElementById("hero-pattern-root"), PatternWaves, {
      preset: "silk",
      pattern: "line",
      wave: "silk",
      spacing: 13,
      markSize: 0.42,
      depth: 0.78,
      light: 0,
      shine: 0.72,
      contrast: 1.16,
      speed: 0.32,
      scale: 1,
      direction: 20,
      color: "#cbd8ee",
      backgroundColor: "rgba(0,0,0,0)",
      opacity: 0.72,
      fade: "edges",
      fadeSize: 0.48,
      interactive: true,
      cursorSize: 72,
      cursorStrength: 0.34,
      intro: true
    });
    console.info("Pattern Waves mounted");
  } catch (error) {
    console.error("Pattern Waves failed to load:", error);
  }
})();
