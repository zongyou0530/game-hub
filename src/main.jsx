import React from "react";
import { createRoot, createPortal } from "react-dom/client";
import { GlassLayer, GlassStyles } from "./components/liquid-glass/glass-layer";
import SpecularButton from "./components/specular-button/SpecularButton";
import StrokeText from "../js/components/StrokeText.jsx";
import GradientASCII from "../js/components/GradientASCII.jsx";
import "./styles.css";

const roots = new WeakMap();

function mountGameHubGlassButton(element, props = {}) {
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
    radius = 16,
    blur = 0,
    tintOpacity = 0.035,
    baseColor,
    lineColor = "#dcecff",
    textColor = "#f5f8ff",
    intensity = 1.1,
    thickness = 0.85,
    glow = 0.45,
    idleIntensity = 0.2,
    ...buttonProps
  } = props;
  root.render(
    <SpecularButton
      size={["sm", "md", "lg"].includes(size) ? size : "md"}
      radius={radius}
      blur={blur}
      tintOpacity={tintOpacity}
      baseColor={baseColor}
      lineColor={lineColor}
      textColor={textColor}
      intensity={intensity}
      thickness={thickness}
      glow={glow}
      idleIntensity={idleIntensity}
      className={"gh-glass-button " + className}
      onClick={onClick}
      {...buttonProps}
    >
      {children}
    </SpecularButton>
  );
  return true;
}

function HomeButton() {
  return (
    <SpecularButton
      size="md"
      radius={14}
      blur={2}
      thickness={0.85}
      glow={0.45}
      idleIntensity={0.2}
      tintOpacity={0.035}
      className="gh-glass-button personal-home-button"
      aria-label="回到首頁"
      title="回到首頁"
      onClick={() => {
        window.location.href = "https://zongyou0530.github.io/yooouwazzup/v2/";
      }}
    >
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <path d="M3 10.8 12 3l9 7.8v9.1a1.1 1.1 0 0 1-1.1 1.1h-5.2v-6.2H9.3V21H4.1A1.1 1.1 0 0 1 3 19.9z" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </SpecularButton>
  );
}

function AdminButton() {
  return (
    <SpecularButton
      id="admin-open"
      size="md"
      radius={14}
      blur={2}
      thickness={0.85}
      glow={0.45}
      idleIntensity={0.2}
      tintOpacity={0.035}
      className="gh-glass-button admin-trigger"
      aria-label="管理內容"
    >
      <span className="admin-trigger-content">
        <span className="admin-dot" />
        <span>管理內容</span>
      </span>
    </SpecularButton>
  );
}

function SearchGlass() {
  const [host, setHost] = React.useState(null);
  React.useLayoutEffect(() => {
    const element = document.querySelector(".search-box");
    if (element) {
      element.setAttribute("data-glass-host", "");
      setHost(element);
    }
    return () => element?.removeAttribute("data-glass-host");
  }, []);
  React.useLayoutEffect(() => {
    const canvas = host?.querySelector(":scope > canvas");
    if (canvas && host.firstChild !== canvas) host.insertBefore(canvas, host.firstChild);
  }, [host]);
  return <>{host && createPortal(<GlassLayer material="clear" tint={0} blur={10} pull={false} live />, host)}<GlassStyles /></>;
}

function App() {
  React.useEffect(() => {
    const homeRoot = document.getElementById("personal-home-root");
    const adminRoot = document.getElementById("admin-open-root");
    if (homeRoot) createRoot(homeRoot).render(<HomeButton />);
    if (adminRoot) createRoot(adminRoot).render(<AdminButton />);
    window.mountGameHubGlassButton = mountGameHubGlassButton;
    return () => { delete window.mountGameHubGlassButton; };
  }, []);
  return null;
}

const appRoot = document.createElement("div");
appRoot.id = "specular-react-root";
document.body.appendChild(appRoot);
createRoot(appRoot).render(<App />);

const heroPattern = document.getElementById("hero-pattern-root");
const heroTitle = document.getElementById("hero-title-root");

if (heroPattern) {
  createRoot(heroPattern).render(
    <GradientASCII
      colors={["#1e3fd8", "#f6f8ff", "#a5d8ff", "#38bdf8"]}
      shape="horizon"
      characters="530zoyu"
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
  );
}

if (heroTitle) {
  const titleRoot = createRoot(heroTitle);
  let titleCycle = 0;
  let hasScrolledAway = false;
  const renderTitle = () => titleRoot.render(
    <StrokeText
      key={titleCycle}
      text="遊戲庫"
      className="library-stroke-title"
      strokeColor="#c7d9f2"
      fillColor="#f5f8ff"
      fontSize={126}
      fontWeight={500}
      strokeWidth={0.8}
      drawDuration={2.7}
      fillDelay={0.2}
      stagger={0.1}
    />
  );
  renderTitle();
  window.addEventListener("scroll", () => {
    if (window.scrollY > 260) hasScrolledAway = true;
    else if (hasScrolledAway) {
      hasScrolledAway = false;
      titleCycle += 1;
      renderTitle();
    }
  }, { passive: true });
}
