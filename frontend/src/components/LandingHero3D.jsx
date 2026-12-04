import React, { useEffect, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { getCappedDPR } from "../utils/webgl";

function TerrainField() {
  const geoRef = useRef();

  useEffect(() => {
    if (!geoRef.current) return;
    const pos = geoRef.current.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = Math.sin(x * 0.55) * 0.25 + Math.cos(y * 0.45) * 0.22;
      pos.setZ(i, z);
    }
    geoRef.current.computeVertexNormals();
  }, []);

  return (
    <mesh rotation={[-Math.PI / 2.2, 0, 0]} position={[0, -1.05, 0]} receiveShadow>
      <planeGeometry ref={geoRef} args={[10, 7, 16, 12]} />
      <meshStandardMaterial color="#238653" flatShading roughness={0.85} />
    </mesh>
  );
}

function CropPrimitives({ mouse }) {
  const groupRef = useRef();
  const tomatoRef = useRef();
  const onionRef = useRef();
  const bananaRef = useRef();
  const paddyRef = useRef();
  const coin1Ref = useRef();
  const coin2Ref = useRef();

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    // Gentle camera parallax
    state.camera.position.x = THREE.MathUtils.lerp(state.camera.position.x, mouse.current.x * 0.65, 0.05);
    state.camera.position.y = THREE.MathUtils.lerp(state.camera.position.y, 1.45 + mouse.current.y * 0.25, 0.05);
    state.camera.lookAt(0, 0, 0);

    if (tomatoRef.current) {
      tomatoRef.current.rotation.y += delta * 0.5;
      tomatoRef.current.position.y = 0.25 + Math.sin(t * 1.1) * 0.08;
    }
    if (onionRef.current) {
      onionRef.current.rotation.y -= delta * 0.45;
      onionRef.current.position.y = 0.2 + Math.cos(t * 1.0) * 0.08;
    }
    if (bananaRef.current) {
      bananaRef.current.rotation.z = 0.45 + Math.sin(t * 0.9) * 0.08;
      bananaRef.current.rotation.y += delta * 0.4;
    }
    if (paddyRef.current) {
      paddyRef.current.rotation.y += delta * 0.35;
    }
    if (coin1Ref.current) {
      coin1Ref.current.rotation.y += delta * 0.9;
      coin1Ref.current.position.y = 1.05 + Math.sin(t * 1.4) * 0.1;
    }
    if (coin2Ref.current) {
      coin2Ref.current.rotation.y -= delta * 0.85;
      coin2Ref.current.position.y = 0.95 + Math.cos(t * 1.2) * 0.1;
    }
  });

  return (
    <group ref={groupRef}>
      {/* Stylized Tomato (sphere + green stem cone) */}
      <group ref={tomatoRef} position={[-1.85, 0.25, 0.35]}>
        <mesh>
          <sphereGeometry args={[0.36, 12, 10]} />
          <meshStandardMaterial color="#DC2626" flatShading roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.36, 0]}>
          <coneGeometry args={[0.14, 0.18, 6]} />
          <meshStandardMaterial color="#174D35" flatShading />
        </mesh>
      </group>

      {/* Stylized Onion / Shallot (teardrop sphere + tip cone) */}
      <group ref={onionRef} position={[-0.6, 0.2, -0.3]}>
        <mesh scale={[1, 0.88, 1]}>
          <sphereGeometry args={[0.34, 12, 10]} />
          <meshStandardMaterial color="#C084FC" flatShading roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.32, 0]}>
          <coneGeometry args={[0.1, 0.22, 6]} />
          <meshStandardMaterial color="#E8F3EA" flatShading />
        </mesh>
      </group>

      {/* Stylized Banana (curved torus arc) */}
      <group ref={bananaRef} position={[0.7, 0.28, 0.25]} rotation={[0.2, 0, 0.45]}>
        <mesh>
          <torusGeometry args={[0.34, 0.11, 8, 14, Math.PI * 0.85]} />
          <meshStandardMaterial color="#E7A83E" flatShading roughness={0.45} />
        </mesh>
      </group>

      {/* Stylized Paddy Sheaf (amber cone cluster) */}
      <group ref={paddyRef} position={[1.85, 0.05, -0.25]}>
        <mesh position={[0, 0.15, 0]}>
          <cylinderGeometry args={[0.08, 0.14, 0.65, 7]} />
          <meshStandardMaterial color="#E7A83E" flatShading />
        </mesh>
        <mesh position={[0, 0.52, 0]}>
          <coneGeometry args={[0.22, 0.35, 7]} />
          <meshStandardMaterial color="#FBBF24" flatShading />
        </mesh>
      </group>

      {/* Floating Harvest Amber Price Pins / Coins */}
      <mesh ref={coin1Ref} position={[-1.15, 1.05, 0.1]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.2, 0.2, 0.06, 14]} />
        <meshStandardMaterial color="#E7A83E" metalness={0.35} roughness={0.35} />
      </mesh>
      <mesh ref={coin2Ref} position={[1.15, 0.95, 0.2]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.18, 0.18, 0.06, 14]} />
        <meshStandardMaterial color="#E8F3EA" metalness={0.25} roughness={0.4} />
      </mesh>
    </group>
  );
}

export default function LandingHero3D({ tabVisible = true }) {
  const containerRef = useRef(null);
  const mouse = useRef({ x: 0, y: 0 });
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

  const handlePointerMove = (e) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    mouse.current.x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    mouse.current.y = -((e.clientY - rect.top) / rect.height - 0.5) * 2;
  };

  const active = inView && tabVisible;

  return (
    <div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      role="img"
      aria-label="Interactive low-poly 3D agricultural landscape showing Tomato, Onion, Banana, Paddy, and market price pins"
      className="relative w-full h-[320px] sm:h-[340px] rounded-2xl overflow-hidden bg-[#123D2A] border border-white/15"
    >
      <Canvas
        dpr={[1, getCappedDPR()]}
        camera={{ position: [0, 1.45, 4.3], fov: 42 }}
        frameloop={active ? "always" : "never"}
      >
        <color attach="background" args={["#123D2A"]} />
        <ambientLight intensity={0.75} />
        <directionalLight position={[4, 6, 3]} intensity={1.0} color="#FFFBEB" />
        <TerrainField />
        <CropPrimitives mouse={mouse} />
      </Canvas>
      <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex items-center justify-between text-[11px] text-emerald-100/85 bg-[#174D35]/80 px-3 py-1.5 rounded-xl border border-white/10">
        <span>Tomato • Onion • Banana • Paddy Market Pins</span>
        <span className="text-[#E7A83E] font-semibold">Move pointer for parallax</span>
      </div>
    </div>
  );
}
