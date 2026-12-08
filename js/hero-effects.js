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
    .replace(/^\\s*['"]use client['"];?\\s*/m, "")
    .replace(/^\\s*import\\s+[^;]+;\\s*$/gm, "")
    .replace(new RegExp("export default " + name + ";?"), "");
  const compiled = window.Babel.transform(source, { presets: ["react"], sourceType: "script" }).code;
  const oglBindings = ogl
    ? "const {Renderer,Program,Mesh,Triangle,RenderTarget,Texture}=OGL;\\n"
    : "";
  return new Function(
    "React",
    "OGL",
    "const {" + hooks.join(",") + "}=React;\\n" + oglBindings + compiled + "\\nreturn " + name + ";"
  )(window.React, ogl || {});
};

(async () => {
  try {
    await waitForRuntime();
  } catch (error) {
    console.error("Hero effects runtime failed:", error);
    return;
  }

  // Tech Text does not depend on WebGL/OGL. Render it first and independently.
  try {
    const TechText = await compileComponent("./js/components/TechText.jsx", "TechText", ["useEffect", "useRef"]);
    const titleRoot = document.getElementById("hero-title-root");
    if (titleRoot) {
      window.ReactDOM.createRoot(titleRoot).render(
        window.React.createElement(TechText, {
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
        })
      );
    }
  } catch (error) {
    console.error("Tech Text failed to load:", error);
  }

  // Load OGL only after Tech Text is already running. A WebGL/CDN failure
  // must never prevent the title effect from appearing.
  try {
    const OGL = await import("https://esm.sh/ogl@1.0.11");
    const PatternWaves = await compileComponent(
      "./js/components/PatternWaves.jsx",
      "PatternWaves",
      ["useEffect", "useMemo", "useRef"],
      OGL
    );
    const patternRoot = document.getElementById("hero-pattern-root");
    if (patternRoot) {
      window.ReactDOM.createRoot(patternRoot).render(
        window.React.createElement(PatternWaves, {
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
          opacity: 0.58,
          fade: "edges",
          fadeSize: 0.48,
          interactive: true,
          cursorSize: 72,
          cursorStrength: 0.34,
          intro: true
        })
      );
    }
  } catch (error) {
    console.error("Pattern Waves failed to load:", error);
  }
})();
