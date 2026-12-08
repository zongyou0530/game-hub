const waitForRuntime = async () => {
  const started = Date.now();
  while ((!window.React || !window.ReactDOM || !window.Babel) && Date.now() - started < 15000) {
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  if (!window.React || !window.ReactDOM || !window.Babel) {
    throw new Error("React / ReactDOM / Babel runtime did not become available");
  }
};

const compileComponent = async (path, name) => {
  const response = await fetch(path, { cache: "no-cache" });
  if (!response.ok) throw new Error("Unable to load " + name + " source (" + response.status + ")");
  let source = await response.text();
  source = source
    .replace(/^\s*['"]use client['"];?\s*/m, "")
    .replace(/^\s*import\s+[^;]+;\s*$/gm, "")
    .replace(new RegExp("export default " + name + ";?"), "");
  const compiled = window.Babel.transform(source, { presets: ["react"], sourceType: "script" }).code;
  const executable = "const {useEffect,useRef}=React;\n" + compiled + "\nreturn " + name + ";";
  return new Function("React", executable)(window.React);
};

const mount = (root, Component, props) => {
  if (!root) throw new Error("Hero mount point is missing");
  const reactRoot = window.ReactDOM.createRoot(root);
  reactRoot.render(window.React.createElement(Component, props));
  return reactRoot;
};

(async () => {
  const titleRoot = document.getElementById("hero-title-root");
  const backgroundRoot = document.getElementById("hero-pattern-root");
  try {
    await waitForRuntime();

    try {
      const TechText = await compileComponent("./js/components/TechText.jsx?v=20261208-09", "TechText");
      mount(titleRoot, TechText, {
        text: "遊戲庫",
        fontFamily: "'Noto Sans TC',sans-serif",
        fontWeight: 800,
        fontSize: 142,
        letterSpacing: 0.10,
        color: "#eeeeee",
        accentColor: "#ffffff",
        align: "center",
        reach: 220,
        softness: 0.72,
        dashLength: 5,
        dashGap: 2,
        strokeWidth: 1.8,
        lineStyle: "dashed",
        reveal: "area",
        specks: 0,
        selection: false,
        labels: false,
        draggable: false,
        bounce: 0.28,
        sweep: true,
        speed: 0.85,
        clickKick: true,
        intro: "none",
        guides: false
      });
      console.info("[Game Hub] React Bits Tech Text mounted");
    } catch (error) {
      console.error("[Game Hub] Tech Text failed:", error);
      if (titleRoot && !titleRoot.querySelector("h2")) {
        titleRoot.innerHTML = "<h2>遊戲庫</h2>";
      }
    }

    try {
      const GradientASCII = await compileComponent("./js/components/GradientASCII.jsx?v=20261208-09", "GradientASCII");
      mount(backgroundRoot, GradientASCII, {
        colors: ["#1e3fd8", "#f6f8ff", "#a5d8ff", "#38bdf8"],
        shape: "horizon",
        characters: " .:-=+*#%@",
        cellSize: 17,
        density: 0.78,
        glyphOpacity: 0.72,
        glow: 0.16,
        depthOfField: 0.18,
        flicker: 0.12,
        softness: 0.68,
        scale: 1.05,
        flow: 0.3,
        speed: 0.32,
        gradientOpacity: 0.58,
        grain: 0.035,
        variation: 0.12,
        mouseInteraction: true,
        scrambleRadius: 0.12,
        clickEffect: "wave",
        intro: true,
        lightMode: false,
        fontFamily: "'JetBrains Mono',ui-monospace,monospace"
      });
      console.info("[Game Hub] React Bits Gradient ASCII mounted");
    } catch (error) {
      console.error("[Game Hub] Gradient ASCII failed:", error);
    }
  } catch (error) {
    console.error("[Game Hub] Hero effects runtime failed:", error);
  }
})();
