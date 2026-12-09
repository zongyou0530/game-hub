import React, { useId } from "react";
import "./StrokeText.css";

/*
 * Stroke Text treatment inspired by React Bits:
 * the SVG outline is drawn first, then the solid fill is wiped in.
 * Uses native SVG/CSS animation so this project does not need an extra runtime.
 */
export default function StrokeText({
  text = "遊戲庫",
  strokeColor = "#c7d9f2",
  fillColor = "#f5f8ff",
  strokeWidth = 1.8,
  drawDuration = 2.1,
  fillDelay = 0.18,
  fontSize = 126,
  fontWeight = 900,
  fontFamily = "'Noto Sans TC', sans-serif",
  className = "",
  style = {}
}) {
  const id = useId().replace(/:/g, "");
  const clipId = `stroke-fill-${id}`;
  return (
    <span
      className={`stroke-text ${className}`.trim()}
      style={{
        ...style,
        "--stroke-duration": `${drawDuration}s`,
        "--stroke-fill-delay": `${drawDuration + fillDelay}s`,
        "--stroke-width": strokeWidth,
        "--stroke-color": strokeColor,
        "--stroke-fill-color": fillColor
      }}
      role="img"
      aria-label={text}
    >
      <svg className="stroke-text__svg" viewBox="0 0 640 180" aria-hidden="true">
        <defs>
          <clipPath id={clipId}>
            <rect className="stroke-text__wipe" x="0" y="0" width="640" height="180" />
          </clipPath>
        </defs>
        <text
          className="stroke-text__outline"
          x="320"
          y="137"
          textAnchor="middle"
          fontSize={fontSize}
          fontWeight={fontWeight}
          fontFamily={fontFamily}
          stroke={strokeColor}
          strokeWidth={strokeWidth}
        >{text}</text>
        <text
          className="stroke-text__fill"
          x="320"
          y="137"
          textAnchor="middle"
          fontSize={fontSize}
          fontWeight={fontWeight}
          fontFamily={fontFamily}
          fill={fillColor}
          clipPath={`url(#${clipId})`}
        >{text}</text>
      </svg>
    </span>
  );
}
