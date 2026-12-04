import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { usePreferences } from "../context/PreferencesContext";

export function MotionPage({ children }) {
  const { effectsDisabled } = usePreferences();
  if (effectsDisabled) return <div>{children}</div>;

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}

export function StaggerGrid({ children, className = "" }) {
  const { effectsDisabled } = usePreferences();
  if (effectsDisabled) return <div className={className}>{children}</div>;

  return (
    <motion.div
      className={className}
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: { transition: { staggerChildren: 0.05 } },
      }}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({ children, className = "" }) {
  const { effectsDisabled } = usePreferences();
  if (effectsDisabled) return <div className={className}>{children}</div>;

  return (
    <motion.div
      className={className}
      variants={{
        hidden: { opacity: 0, y: 8 },
        visible: { opacity: 1, y: 0, transition: { duration: 0.22 } },
      }}
    >
      {children}
    </motion.div>
  );
}

export function AnimatedNumber({ value, formatter = (v) => v }) {
  const { effectsDisabled } = usePreferences();
  const numeric = Number(value);
  const [display, setDisplay] = useState(Number.isFinite(numeric) ? numeric : 0);

  useEffect(() => {
    if (!Number.isFinite(numeric)) return;
    if (effectsDisabled) {
      setDisplay(numeric);
      return;
    }
    let raf;
    const duration = 260;
    const start = performance.now();
    const from = 0;

    const step = (now) => {
      const progress = Math.min(1, (now - start) / duration);
      setDisplay(from + (numeric - from) * progress);
      if (progress < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [numeric, effectsDisabled]);

  if (value === null || value === undefined || Number.isNaN(numeric)) {
    return <span>—</span>;
  }
  return <span>{formatter(Math.round(display))}</span>;
}
