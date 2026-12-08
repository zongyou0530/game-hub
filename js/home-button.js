(() => {
  const root = document.getElementById("personal-home-root");
  if (!root || !window.React || !window.ReactDOM || !window.Babel) return;
  (async () => {
    try {
      const response = await fetch("https://zongyou0530.github.io/yooouwazzup/v2/vendor/SpecularButton.jsx?v=2.8.2", { cache: "no-cache" });
      if (!response.ok) throw new Error("SpecularButton source unavailable");
      let source = await response.text();
      source = source.replace(/^\\s*import\\s+[^;]+;\\s*$/gm, "").replace(/^\\s*['"]use client['"];?\\s*/, "");
      source = source.replace("export default SpecularButton;", "window.__PersonalHomeButton = SpecularButton;");
      const compiled = Babel.transform("const {useEffect,useRef}=React;\\n" + source, { presets: ["react"], sourceType: "script" }).code;
      new Function("React", "window", compiled)(window.React, window);
      window.mountGameHubGlassButton = (element, props = {}, children = undefined) => {
        if (!element || !window.__PersonalHomeButton) return false;
        const root = ReactDOM.createRoot(element);
        const component = children === undefined
          ? React.createElement(window.__PersonalHomeButton, props)
          : React.createElement(window.__PersonalHomeButton, props, children);
        root.render(component);
        return true;
      };
      const icon = React.createElement("svg", { viewBox: "0 0 24 24", width: 18, height: 18, "aria-hidden": "true" },
        React.createElement("path", { d: "M3 10.8 12 3l9 7.8v9.1a1.1 1.1 0 0 1-1.1 1.1h-5.2v-6.2H9.3V21H4.1A1.1 1.1 0 0 1 3 19.9z", fill: "none", stroke: "currentColor", strokeWidth: "1.65", strokeLinecap: "round", strokeLinejoin: "round" }));
      window.mountGameHubGlassButton(root, {
        className: "personal-home-button", size: "md", radius: 999, blur: 18, tintOpacity: .1,
        "aria-label": "回到首頁", title: "回到首頁",
        onClick: () => { window.location.href = "https://zongyou0530.github.io/yooouwazzup/v2/"; }
      }, icon);
      const adminRoot = document.getElementById("admin-open-root");
      if (adminRoot) window.mountGameHubGlassButton(adminRoot, {
        className: "gh-glass-button gh-admin-glass", size: "sm", radius: 999, blur: 18, tintOpacity: .1,
        baseColor: "#151b25", lineColor: "#dcecff", textColor: "#f4f7fb", intensity: 1.05,
        children: "管理內容"
      });
    } catch (error) {
      console.error("Game Hub glass buttons failed:", error);
    }
  })();
})();
