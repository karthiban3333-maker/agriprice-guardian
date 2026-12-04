import React, { useRef, useState } from "react";
import { usePreferences } from "../context/PreferencesContext";

export default function TiltCard({ children, className = "" }) {
  const { effectsDisabled } = usePreferences();
  const cardRef = useRef(null);
  const [transform, setTransform] = useState("perspective(900px) rotateX(0deg) rotateY(0deg)");

  const isTouch =
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(pointer: coarse)").matches;

  const tiltEnabled = !effectsDisabled && !isTouch;

  const handleMouseMove = (e) => {
    if (!tiltEnabled || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    const rotX = (-y * 6).toFixed(2);
    const rotY = (x * 6).toFixed(2);
    setTransform(`perspective(900px) rotateX(${rotX}deg) rotateY(${rotY}deg) scale3d(1.01,1.01,1.01)`);
  };

  const handleMouseLeave = () => {
    if (!tiltEnabled) return;
    setTransform("perspective(900px) rotateX(0deg) rotateY(0deg) scale3d(1,1,1)");
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={tiltEnabled ? { transform, transition: "transform 180ms ease-out" } : undefined}
      className={className}
    >
      {children}
    </div>
  );
}
