"use client";

import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import * as THREE from "three";
import { WORLDS, worldStore } from "./worlds";

/*
 * The landing page's 3D layer: floating gym equipment (plates, dumbbells, kettlebells) and faceted
 * "energy crystals", with ribbons of light flowing behind them. Everything is built from three.js
 * primitives (nothing to download), lit by a generated studio environment, and eases into the
 * active world's colours and arrangement. Loaded only on capable devices (see world-canvas.tsx).
 */

type Kind = "plate" | "dumbbell" | "kettlebell" | "crystal";
type Floater = { kind: Kind; base: THREE.Vector3; scale: number; spin: THREE.Vector3; phase: number };

// Positions favour the sides, so text in the middle/left stays readable.
const LAYOUT: Floater[] = [
  { kind: "plate", base: new THREE.Vector3(3.6, 1.6, -1), scale: 1.05, spin: new THREE.Vector3(0.25, 0.4, 0.1), phase: 0 },
  { kind: "dumbbell", base: new THREE.Vector3(4.4, -1.4, 0.2), scale: 0.95, spin: new THREE.Vector3(0.15, 0.3, 0.35), phase: 1.3 },
  { kind: "crystal", base: new THREE.Vector3(2.3, 0.1, 1.2), scale: 0.55, spin: new THREE.Vector3(0.3, 0.6, 0.1), phase: 2.1 },
  { kind: "kettlebell", base: new THREE.Vector3(4.9, 0.6, -2.4), scale: 0.9, spin: new THREE.Vector3(0.1, 0.35, 0.15), phase: 0.7 },
  { kind: "crystal", base: new THREE.Vector3(1.7, -2.4, -1.2), scale: 0.45, spin: new THREE.Vector3(0.5, 0.3, 0.2), phase: 3.4 },
  { kind: "plate", base: new THREE.Vector3(-2.2, 3.6, -4.5), scale: 0.7, spin: new THREE.Vector3(0.2, 0.3, 0.25), phase: 4.2 },
  { kind: "crystal", base: new THREE.Vector3(-1.4, -3.4, -2.5), scale: 0.5, spin: new THREE.Vector3(0.35, 0.5, 0.1), phase: 5.1 },
  { kind: "dumbbell", base: new THREE.Vector3(-3.4, -3.1, -5), scale: 0.75, spin: new THREE.Vector3(0.2, 0.25, 0.3), phase: 2.8 },
  { kind: "crystal", base: new THREE.Vector3(5.4, 2.9, -3.4), scale: 0.5, spin: new THREE.Vector3(0.4, 0.2, 0.3), phase: 1.9 },
];

// How far the arrangement turns in each world (radians).
const WORLD_TURNS = [0, 0.35, -0.3, 0.45, -0.25, 0];

/** A weight plate in profile: outer rim, recessed face, raised hub, centre hole; turned on a lathe. */
function plateGeometry(radius = 0.75) {
  const r = radius;
  const profile = [
    [0.09 * r, -0.07],
    [0.2 * r, -0.07],
    [0.2 * r, -0.11],
    [0.32 * r, -0.11],
    [0.38 * r, -0.06],
    [0.82 * r, -0.06],
    [0.9 * r, -0.13],
    [r, -0.13],
    [r, 0.13],
    [0.9 * r, 0.13],
    [0.82 * r, 0.06],
    [0.38 * r, 0.06],
    [0.32 * r, 0.11],
    [0.2 * r, 0.11],
    [0.2 * r, 0.07],
    [0.09 * r, 0.07],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const geometry = new THREE.LatheGeometry(profile, 64);
  geometry.rotateX(Math.PI / 2);
  return geometry;
}

function useEquipment() {
  return useMemo(() => {
    const plate = plateGeometry();
    const smallPlate = plateGeometry(0.42);
    const bar = new THREE.CylinderGeometry(0.055, 0.055, 1.7, 24);
    bar.rotateZ(Math.PI / 2);
    const bell = new THREE.SphereGeometry(0.55, 48, 32);
    bell.scale(1, 0.9, 1);
    const handle = new THREE.TorusGeometry(0.34, 0.075, 20, 48, Math.PI);
    handle.translate(0, 0.42, 0);
    const crystal = new THREE.OctahedronGeometry(0.6, 0);
    crystal.scale(0.75, 1.35, 0.75);
    return { plate, smallPlate, bar, bell, handle, crystal };
  }, []);
}

function useMaterials() {
  return useMemo(() => {
    const metal = new THREE.MeshStandardMaterial({ color: WORLDS[0].metal, metalness: 1, roughness: 0.22 });
    const accent = new THREE.MeshPhysicalMaterial({ color: WORLDS[0].accent, metalness: 0.35, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.15 });
    const crystal = new THREE.MeshPhysicalMaterial({
      color: WORLDS[0].accent,
      metalness: 0.2,
      roughness: 0.05,
      clearcoat: 1,
      flatShading: true,
      emissive: WORLDS[0].glow,
      emissiveIntensity: 0.35,
    });
    return { metal, accent, crystal };
  }, []);
}

function Equipment({ kind, geo, mat }: { kind: Kind; geo: ReturnType<typeof useEquipment>; mat: ReturnType<typeof useMaterials> }) {
  switch (kind) {
    case "plate":
      return <mesh geometry={geo.plate} material={mat.accent} />;
    case "dumbbell":
      return (
        <group>
          <mesh geometry={geo.bar} material={mat.metal} />
          {[-0.62, -0.5, 0.5, 0.62].map((x) => (
            <mesh key={x} geometry={geo.smallPlate} material={Math.abs(x) > 0.55 ? mat.metal : mat.accent} position={[x, 0, 0]} rotation={[0, Math.PI / 2, 0]} />
          ))}
        </group>
      );
    case "kettlebell":
      return (
        <group>
          <mesh geometry={geo.bell} material={mat.accent} />
          <mesh geometry={geo.handle} material={mat.metal} />
        </group>
      );
    case "crystal":
      return <mesh geometry={geo.crystal} material={mat.crystal} />;
  }
}

/** Ribbons of silk: long strips that wave and twist in a shader, softly tinted over the light page. */
const silkVertex = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 p = position;
    float x = p.x;
    float t = uTime * 0.35 + uSeed;
    p.y += sin(x * 0.55 + t * 1.6) * 0.7 + sin(x * 1.25 - t) * 0.22;
    p.z += cos(x * 0.45 + t * 1.2) * 0.9;
    // Twist the ribbon's width (position.y) around its length, like silk turning in the air.
    float twist = sin(x * 0.35 + t) * 1.1;
    p.y += position.y * (cos(twist) - 1.0);
    p.z += position.y * sin(twist);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;
const silkFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    float across = smoothstep(0.0, 0.5, vUv.y) * smoothstep(1.0, 0.5, vUv.y);
    float along = smoothstep(0.0, 0.15, vUv.x) * smoothstep(1.0, 0.85, vUv.x);
    float sheen = 0.55 + 0.45 * sin(vUv.x * 40.0 + vUv.y * 6.0);
    gl_FragColor = vec4(uColor * (0.6 + 0.4 * sheen), across * along * uOpacity);
  }
`;

function Silk({ seed, y, z, opacity, width }: { seed: number; y: number; z: number; opacity: number; width: number }) {
  const material = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(
    () => ({ uTime: { value: 0 }, uSeed: { value: seed }, uColor: { value: new THREE.Color(WORLDS[0].glow) }, uOpacity: { value: opacity } }),
    [seed, opacity],
  );
  const target = useMemo(() => new THREE.Color(), []);
  useFrame((state, delta) => {
    if (!material.current) return;
    material.current.uniforms.uTime.value = state.clock.elapsedTime;
    target.set(WORLDS[worldStore.get()].glow);
    (material.current.uniforms.uColor.value as THREE.Color).lerp(target, Math.min(1, delta * 2));
  });
  return (
    <mesh position={[0, y, z]} rotation={[0.2, 0, 0.26]}>
      <planeGeometry args={[18, width, 240, 1]} />
      <shaderMaterial
        ref={material}
        vertexShader={silkVertex}
        fragmentShader={silkFragment}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.NormalBlending}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

function Floaters({ compact }: { compact: boolean }) {
  const geo = useEquipment();
  const mat = useMaterials();
  const group = useRef<THREE.Group>(null);
  const items = useRef<(THREE.Group | null)[]>([]);
  const layout = compact ? LAYOUT.filter((_, i) => i % 3 !== 2) : LAYOUT;
  const colours = useMemo(() => ({ metal: new THREE.Color(), accent: new THREE.Color(), glow: new THREE.Color() }), []);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const world = WORLDS[worldStore.get()];
    const ease = Math.min(1, delta * 1.8);
    mat.metal.color.lerp(colours.metal.set(world.metal), ease);
    mat.accent.color.lerp(colours.accent.set(world.accent), ease);
    mat.crystal.color.lerp(colours.accent, ease);
    mat.crystal.emissive.lerp(colours.glow.set(world.glow), ease);
    // Each world turns the whole arrangement to a new angle: a new environment on every swipe.
    if (group.current) {
      const index = worldStore.get();
      const follow = Math.min(1, delta * 1.2);
      // A gentle, alternating turn per world: a new arrangement that still keeps to the right.
      const turn = WORLD_TURNS[index] ?? 0;
      group.current.rotation.y += (turn - group.current.rotation.y) * follow;
      // The hero keeps to its framed photo and the silk; the equipment arrives from the first scene on.
      const size = index === 0 ? 0.001 : 1;
      group.current.scale.setScalar(group.current.scale.x + (size - group.current.scale.x) * Math.min(1, delta * 3));
    }
    layout.forEach((f, i) => {
      const obj = items.current[i];
      if (!obj) return;
      obj.position.set(
        f.base.x * (compact ? 0.62 : 1),
        f.base.y + Math.sin(t * 0.6 + f.phase) * 0.28,
        f.base.z + Math.cos(t * 0.4 + f.phase) * 0.2,
      );
      obj.rotation.x += f.spin.x * delta * 0.5;
      obj.rotation.y += f.spin.y * delta * 0.5;
      obj.rotation.z += f.spin.z * delta * 0.5;
    });
  });

  return (
    <group ref={group}>
      {layout.map((f, i) => (
        <group
          key={i}
          ref={(el) => {
            items.current[i] = el;
          }}
          scale={f.scale * (compact ? 0.8 : 1)}
          rotation={[f.phase, f.phase * 0.7, 0]}
        >
          <Equipment kind={f.kind} geo={geo} mat={mat} />
        </group>
      ))}
    </group>
  );
}

/**
 * Text sits on the left in every world except the last (centred) one, so on wide screens the
 * equipment and ribbons ease toward the right there, clear of the headline.
 */
function ClearOfText({ compact, children }: { compact: boolean; children: React.ReactNode }) {
  const group = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (!group.current) return;
    const index = worldStore.get();
    const targetX = compact || index === WORLDS.length - 1 ? 0 : 1.3;
    group.current.position.x += (targetX - group.current.position.x) * Math.min(1, delta * 1.2);
  });
  return <group ref={group}>{children}</group>;
}

/** Camera follows the pointer a little (or drifts on its own on touch screens). */
function CameraRig({ followPointer }: { followPointer: boolean }) {
  const pointer = useRef({ x: 0, y: 0 });
  useEffect(() => {
    if (!followPointer) return;
    const onMove = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", onMove);
    return () => window.removeEventListener("pointermove", onMove);
  }, [followPointer]);
  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const tx = followPointer ? pointer.current.x * 0.9 : Math.sin(t * 0.15) * 0.6;
    const ty = followPointer ? -pointer.current.y * 0.6 : Math.cos(t * 0.12) * 0.3;
    const ease = Math.min(1, delta * 1.5);
    state.camera.position.x += (tx - state.camera.position.x) * ease;
    state.camera.position.y += (ty - state.camera.position.y) * ease;
    state.camera.lookAt(0, 0, 0);
  });
  return null;
}

function StudioEnvironment() {
  const gl = useThree((state) => state.gl);
  const texture = useMemo(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    return env;
  }, [gl]);
  useEffect(() => () => texture.dispose(), [texture]);
  return <primitive attach="environment" object={texture} />;
}

export default function ForgeScene({ compact, followPointer, running }: { compact: boolean; followPointer: boolean; running: boolean }) {
  return (
    <Canvas
      frameloop={running ? "always" : "never"}
      dpr={[1, compact ? 1.5 : 1.75]}
      camera={{ position: [0, 0, 10], fov: 42 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      scene={{ environmentIntensity: 0.9 }}
      aria-hidden
    >
      <StudioEnvironment />
      <ambientLight intensity={0.6} />
      <directionalLight position={[5, 6, 6]} intensity={2.2} />
      <pointLight position={[-6, -2, 3]} intensity={18} color="#f3dcb8" distance={20} />
      <ClearOfText compact={compact}>
        <Silk seed={0} y={-0.9} z={-3.5} opacity={0.2} width={1.4} />
        <Silk seed={2.4} y={0.6} z={-5.5} opacity={0.14} width={2.2} />
        <Floaters compact={compact} />
      </ClearOfText>
      <CameraRig followPointer={followPointer} />
    </Canvas>
  );
}
