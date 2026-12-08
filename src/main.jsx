import React, { useLayoutEffect } from "react";
import { createRoot, createPortal } from "react-dom/client";
import { GlassButton } from "./components/liquid-glass/glass-button";
import { GlassLayer, GlassStyles } from "./components/liquid-glass/glass-layer";
import TechText from "../js/components/TechText.jsx";
import GradientASCII from "../js/components/GradientASCII.jsx";
import "./styles.css";

function PortalGlass({ host, tint = 0.16, pull = true }) {
  useLayoutEffect(() => {
    const canvas = host.querySelector(":scope > canvas");
    if (canvas && host.firstChild !== canvas) host.insertBefore(canvas, host.firstChild);
  }, [host]);
  return createPortal(
    <GlassLayer material="clear" tint={tint} pull={pull} />,
    host
  );
}

const roots = new WeakMap();

function mountGlassButton(element, props = {}) {
  if (!element) return false;
  const previous = roots.get(element);
  if (previous) previous.unmount();

  const root = createRoot(element);
  roots.set(element, root);

  const {
    children = "",
    className = "",
    size = "md",
    onClick,
    ...rest
  } = props;

  root.render(
    <GlassButton
      material="clear"
      tint={0.16}
      pull
      size={["sm", "md", "lg", "xl"].includes(size) ? size : "md"}
      className={`gh-glass-button ${className}`}
      onClick={onClick}
      {...rest}
    >
      {children}
    </GlassButton>
  );
  return true;
}

function HomeButton() {
  return (
    <GlassButton
      material="clear"
      tint={0.14}
      size="md"
      pull
      className="gh-glass-button personal-home-button"
      aria-label="回到首頁"
      title="回到首頁"
      onClick={() => {
        window.location.href = "https://zongyou0530.github.io/yooouwazzup/v2/";
      }}
      icon={
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <path d="M3 10.8 12 3l9 7.8v9.1a1.1 1.1 0 0 1-1.1 1.1h-5.2v-6.2H9.3V21H4.1A1.1 1.1 0 0 1 3 19.9z" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      }
      iconPosition="start"
    />
  );
}

function AdminButton() {
  return (
    <GlassButton
      id="admin-open"
      material="clear"
      tint={0.17}
      size="md"
      pull
      className="gh-glass-button admin-trigger"
    >
      <span className="admin-dot" />
      管理內容
    </GlassButton>
  );
}

function HeroEffects() {
  return (
    <>
      <div className="hero-pattern-layer" id="hero-pattern-root" aria-hidden="true">
        <GradientASCII
          colors={["#1e3fd8", "#f6f8ff", "#a5d8ff", "#38bdf8"]}
          shape="horizon"
          characters=" =+xX0S8#@"
          cellSize={18}
          density={0.8}
          glyphOpacity={0.85}
          glow={0.2}
          depthOfField={0}
          flicker={0.2}
          softness={0.5}
          scale={1}
          flow={0.5}
          speed={1}
          gradientOpacity={0.9}
          grain={0.08}
          variation={0}
          mouseInteraction
          scrambleRadius={0.12}
          clickEffect="wave"
          intro
          lightMode={false}
          fontFamily="'JetBrains Mono',ui-monospace,monospace"
        />
      </div>
      <div className="hero-title-root" id="hero-title-root">
        <TechText
          text="遊戲庫"
          fontFamily="'Noto Sans TC',sans-serif"
          fontWeight={800}
          fontSize={142}
          letterSpacing={0.10}
          color="#eeeeee"
          accentColor="#ffffff"
          align="center"
          reach={220}
          softness={0.72}
          dashLength={5}
          dashGap={2}
          strokeWidth={1.8}
          lineStyle="dashed"
          reveal="area"
          specks={0}
          selection={false}
          labels={false}
          draggable={false}
          bounce={0.28}
          sweep
          speed={0.85}
          clickKick
          intro="none"
          guides={false}
        />
      </div>
    </>
  );
}

function GlassMounts() {
  const [, forceScan] = React.useReducer((n) => n + 1, 0);
  const targets = React.useRef(new Set());

  React.useEffect(() => {
    const scan = () => {
      let changed = false;
      const selector = "button, a.button, label.button";
      document.querySelectorAll(selector).forEach((host) => {
        if (
          host.closest("#admin-open-root, #personal-home-root, .glass-button-mount") ||
          host.hasAttribute("data-no-glass") ||
          targets.current.has(host)
        ) return;
        host.setAttribute("data-glass-host", "");
        targets.current.add(host);
        changed = true;
      });

      const search = document.querySelector(".search-box");
      if (search && !targets.current.has(search)) {
        search.setAttribute("data-glass-host", "");
        targets.current.add(search);
        changed = true;
      }

      if (changed) forceScan();
    };

    scan();
    const observer = new MutationObserver((records) => {
      if (records.some((record) => record.addedNodes.length || record.removedNodes.length)) scan();
    });
    observer.observe(document.body, { childList: true, subtree: true });

    return () => observer.disconnect();
  }, []);

  return (
    <>
      <GlassStyles />
      {[...targets.current].map((host, index) => (
        <PortalGlass key={index} host={host} tint={host.classList.contains("search-box") ? 0.12 : 0.16} pull={!host.classList.contains("search-box")} />
      ))}
    </>
  );
}

function App() {
  React.useEffect(() => {
    const homeRoot = document.getElementById("personal-home-root");
    const adminRoot = document.getElementById("admin-open-root");
    if (homeRoot) createRoot(homeRoot).render(<HomeButton />);
    if (adminRoot) createRoot(adminRoot).render(<AdminButton />);

    window.mountGameHubGlassButton = mountGlassButton;

    return () => {
      delete window.mountGameHubGlassButton;
    };
  }, []);

  return <GlassMounts />;
}

const appRoot = document.createElement("div");
appRoot.id = "liquid-glass-react-root";
document.body.appendChild(appRoot);
createRoot(appRoot).render(<App />);

const heroPattern = document.getElementById("hero-pattern-root");
const heroTitle = document.getElementById("hero-title-root");
if (heroPattern && heroTitle) {
  // The React Bits components are mounted by this same React 19 runtime.
  const heroRoot = createRoot(heroPattern.parentElement);
  heroRoot.render(
    <section className="library-hero" aria-label="遊戲庫">
      <HeroEffects />
      <div className="hero-content">
        <div className="hero-kicker">@zongyooou</div>
        <div className="hero-tools">
          <label className="search-box">
            <span>⌕</span>
            <input id="game-search" type="search" placeholder="搜尋遊戲..." aria-label="搜尋遊戲" />
          </label>
        </div>
      </div>
    </section>
  );
}