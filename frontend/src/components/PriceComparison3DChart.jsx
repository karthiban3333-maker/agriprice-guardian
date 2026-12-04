import React, { useMemo, useRef, useState, useEffect } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, Text } from "@react-three/drei";
import { getCappedDPR } from "../utils/webgl";
import { formatINR } from "../utils/format";

function BarsScene({ markets }) {
  const topMarkets = markets.slice(0, 6);
  const maxPrice = useMemo(() => {
    let m = 1;
    topMarkets.forEach((mkt) => {
      (mkt.history_7d || []).forEach((h) => {
        if (h.modal_price > m) m = h.modal_price;
      });
    });
    return m;
  }, [topMarkets]);

  return (
    <group position={[0, -0.8, 0]}>
      {/* Base grid floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <planeGeometry args={[9, 6]} />
        <meshStandardMaterial color="#E8F3EA" />
      </mesh>

      {topMarkets.map((mkt, mIdx) => {
        const z = (mIdx - (topMarkets.length - 1) / 2) * 0.9;
        const hist = mkt.history_7d || [];
        const barColor = mkt.is_best_net_return ? "#174D35" : "#238653";
        return (
          <group key={mkt.mandi_id}>
            <Text
              position={[-3.6, 0.08, z]}
              rotation={[-Math.PI / 2, 0, 0]}
              fontSize={0.18}
              color="#1D2B24"
              anchorX="right"
            >
              {mkt.mandi_name.split(" ").slice(0, 2).join(" ")}
            </Text>
            {hist.map((h, dIdx) => {
              const x = (dIdx - (hist.length - 1) / 2) * 0.72;
              const height = Math.max(0.2, (h.modal_price / maxPrice) * 2.2);
              const isLatest = dIdx === hist.length - 1;
              return (
                <mesh
                  key={`${mkt.mandi_id}-${h.date}`}
                  position={[x, height / 2, z]}
                >
                  <boxGeometry args={[0.42, height, 0.42]} />
                  <meshStandardMaterial
                    color={isLatest && mkt.is_best_net_return ? "#E7A83E" : barColor}
                    roughness={0.45}
                  />
                </mesh>
              );
            })}
          </group>
        );
      })}
    </group>
  );
}

export default function PriceComparison3DChart({ markets, tabVisible = true }) {
  const containerRef = useRef(null);
  const [inView, setInView] = useState(true);

  useEffect(() => {
    if (!containerRef.current || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(
      (entries) => setInView(entries[0]?.isIntersecting ?? true),
      { threshold: 0.1 }
    );
    obs.observe(containerRef.current);
    return () => obs.disconnect();
  }, []);

  const topMandi = markets[0];

  return (
    <div className="space-y-2">
      <div
        ref={containerRef}
        role="img"
        aria-label="Rotatable 3D bar chart comparing modal prices across mandis over recent days"
        className="relative h-72 w-full rounded-xl overflow-hidden border border-emerald-900/15 bg-[#F6F8F5]"
      >
        <Canvas
          dpr={[1, getCappedDPR()]}
          camera={{ position: [4.2, 3.6, 5.2], fov: 42 }}
          frameloop={inView && tabVisible ? "demand" : "never"}
        >
          <color attach="background" args={["#F6F8F5"]} />
          <ambientLight intensity={0.8} />
          <directionalLight position={[5, 8, 5]} intensity={0.9} />
          <BarsScene markets={markets} />
          <OrbitControls enablePan={false} maxPolarAngle={Math.PI / 2.1} minDistance={4} maxDistance={10} />
        </Canvas>
        <div className="pointer-events-none absolute bottom-2 left-3 right-3 flex flex-wrap items-center justify-between gap-2 text-[11px] bg-white/90 text-[#1D2B24] px-3 py-1.5 rounded-lg border border-slate-200">
          <span>Drag to rotate 3D price bars (Days X × Mandis Z)</span>
          {topMandi && (
            <span className="font-semibold text-[#174D35]">
              Best Net (#1 Gold): {topMandi.mandi_name} ({formatINR(topMandi.modal_price)}/qtl)
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
