"use client";

import React, { useRef, useMemo, Suspense } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Stars, PerspectiveCamera } from "@react-three/drei";
import * as THREE from "three";
import Link from "next/link";
import { ArrowLeft, Sparkles, Atom, Zap, ChevronDown } from "lucide-react";

// ═══════════════════════════════════════════════════════════════════
// PARTICLE FIELD - Cosmic Dust
// ═══════════════════════════════════════════════════════════════════
function CosmicParticles({ count = 3000 }: { count?: number }) {
    const points = useRef<THREE.Points>(null!);

    const particlesPosition = useMemo(() => {
        const positions = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
            const x = (Math.random() - 0.5) * 50;
            const y = (Math.random() - 0.5) * 50;
            const z = (Math.random() - 0.5) * 50;
            positions[i * 3] = x;
            positions[i * 3 + 1] = y;
            positions[i * 3 + 2] = z;
        }
        return positions;
    }, [count]);

    useFrame((state) => {
        if (!points.current) return;
        points.current.rotation.y = state.clock.elapsedTime * 0.01;
        points.current.rotation.x = state.clock.elapsedTime * 0.005;
    });

    return (
        <points ref={points}>
            <bufferGeometry>
                <bufferAttribute
                    attach="attributes-position"
                    count={particlesPosition.length / 3}
                    array={particlesPosition}
                    itemSize={3}
                />
            </bufferGeometry>
            <pointsMaterial
                size={0.03}
                color="#a78bfa"
                transparent
                opacity={0.6}
                sizeAttenuation
            />
        </points>
    );
}

// ═══════════════════════════════════════════════════════════════════
// EARTH - Stylized Planet (ตำแหน่งศูนย์กลางอยู่ที่ group wrapper ใน Scene)
// ═══════════════════════════════════════════════════════════════════
function Earth() {
    const meshRef = useRef<THREE.Mesh>(null!);

    useFrame((state) => {
        if (!meshRef.current) return;
        meshRef.current.rotation.y = state.clock.elapsedTime * 0.02;
    });

    return (
        <group>
            <mesh ref={meshRef}>
                <sphereGeometry args={[5, 64, 64]} />
                <meshStandardMaterial
                    color="#1a365d"
                    emissive="#0d4f8b"
                    emissiveIntensity={0.15}
                    roughness={0.8}
                    metalness={0.2}
                />
            </mesh>

            {/* Atmosphere Glow */}
            <mesh scale={1.05}>
                <sphereGeometry args={[5, 32, 32]} />
                <meshBasicMaterial
                    color="#4299e1"
                    transparent
                    opacity={0.1}
                    side={THREE.BackSide}
                />
            </mesh>

            {/* Outer Glow */}
            <mesh scale={1.15}>
                <sphereGeometry args={[5, 32, 32]} />
                <meshBasicMaterial
                    color="#667eea"
                    transparent
                    opacity={0.05}
                    side={THREE.BackSide}
                />
            </mesh>
        </group>
    );
}

// ═══════════════════════════════════════════════════════════════════
// HERO PRODUCT - Orbiting around Earth + self rotation (Luxury)
// ═══════════════════════════════════════════════════════════════════
function OrbitingHeroProduct({
    earthPosition,
    orbitRadius = 7.2,
    orbitSpeed = 0.18,
    selfRotateSpeed = 0.35,
}: {
    earthPosition: THREE.Vector3;
    orbitRadius?: number;
    orbitSpeed?: number;
    selfRotateSpeed?: number;
}) {
    const groupRef = useRef<THREE.Group>(null!);
    const boxRef = useRef<THREE.Mesh>(null!);

    useFrame((state) => {
        const t = state.clock.elapsedTime;

        // วงโคจรแบบนุ่ม ๆ + ยกสูงจากโลกเล็กน้อย
        const x = Math.cos(t * orbitSpeed) * orbitRadius;
        const z = Math.sin(t * orbitSpeed) * orbitRadius;
        const y = Math.sin(t * orbitSpeed * 0.7) * 0.6;

        if (groupRef.current) {
            groupRef.current.position.set(
                earthPosition.x + x,
                earthPosition.y + 3.2 + y,
                earthPosition.z + z
            );

            // หันหน้าเข้าหาศูนย์กลางโลก
            groupRef.current.lookAt(earthPosition.x, earthPosition.y + 1.5, earthPosition.z);
        }

        if (boxRef.current) {
            boxRef.current.rotation.y += 0.01 * selfRotateSpeed;
            boxRef.current.rotation.x = Math.sin(t * 0.4) * 0.03;
            boxRef.current.scale.setScalar(1 + Math.sin(t * 0.7) * 0.015);
        }
    });

    return (
        <group ref={groupRef}>
            {/* Main Product Box */}
            <mesh ref={boxRef} castShadow>
                <boxGeometry args={[1.5, 2.5, 0.8]} />
                <meshPhysicalMaterial
                    color="#1a1a2e"
                    metalness={0.9}
                    roughness={0.12}
                    clearcoat={1}
                    clearcoatRoughness={0.12}
                    envMapIntensity={1.6}
                />
            </mesh>

            {/* Glowing Accent Strip */}
            <mesh position={[0, 0, 0.41]}>
                <planeGeometry args={[1.3, 0.1]} />
                <meshBasicMaterial color="#ec4899" />
            </mesh>

            {/* Logo Area */}
            <mesh position={[0, 0.5, 0.41]}>
                <planeGeometry args={[0.8, 0.3]} />
                <meshBasicMaterial color="#ec4899" transparent opacity={0.3} />
            </mesh>

            {/* Rim Rings */}
            <mesh position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[1.5, 0.02, 16, 120]} />
                <meshBasicMaterial color="#06b6d4" transparent opacity={0.5} />
            </mesh>

            <mesh position={[0, 0.3, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[1.3, 0.01, 16, 120]} />
                <meshBasicMaterial color="#8b5cf6" transparent opacity={0.35} />
            </mesh>
        </group>
    );
}

// ═══════════════════════════════════════════════════════════════════
// LIGHTING SETUP - Cinematic 3-Point + Accent
// ═══════════════════════════════════════════════════════════════════
function LightingSetup() {
    return (
        <>
            <spotLight
                position={[5, 5, 5]}
                angle={0.3}
                penumbra={1}
                intensity={2}
                color="#ffffff"
                castShadow
            />

            <spotLight
                position={[-5, 3, -5]}
                angle={0.4}
                penumbra={0.5}
                intensity={1.5}
                color="#06b6d4"
            />

            <pointLight position={[-3, 2, 5]} intensity={0.5} color="#8b5cf6" />
            <pointLight position={[3, -2, 3]} intensity={0.8} color="#ec4899" />
            <ambientLight intensity={0.15} color="#1e1b4b" />
        </>
    );
}

// ═══════════════════════════════════════════════════════════════════
// MAIN SCENE
// ═══════════════════════════════════════════════════════════════════
function Scene() {
    const earthPos = useMemo(() => new THREE.Vector3(0, -2.5, -10), []);

    return (
        <>
            <PerspectiveCamera makeDefault position={[0, 0.5, 7]} fov={50} />

            {/* ปิด autoRotate กล้อง เพื่อให้ motion หลักเป็น product orbit */}
            <OrbitControls
                enableZoom={false}
                enablePan={false}
                autoRotate={false}
                maxPolarAngle={Math.PI / 1.8}
                minPolarAngle={Math.PI / 2.5}
            />

            {/* Background */}
            <color attach="background" args={["#030014"]} />
            <fog attach="fog" args={["#030014", 10, 60]} />
            <Stars
                radius={120}
                depth={60}
                count={4000}
                factor={4}
                saturation={0}
                fade
                speed={1}
            />

            {/* Cosmic Dust */}
            <CosmicParticles count={2000} />

            {/* Earth */}
            <group position={[earthPos.x, earthPos.y, earthPos.z]}>
                <Earth />
            </group>

            {/* Orbiting Product */}
            <OrbitingHeroProduct earthPosition={earthPos} orbitRadius={7.2} orbitSpeed={0.18} />

            {/* Lights */}
            <LightingSetup />
        </>
    );
}

// ═══════════════════════════════════════════════════════════════════
// PRODUCT PAGE COMPONENT
// ═══════════════════════════════════════════════════════════════════
export default function ProductPage() {
    return (
        <div className="relative h-screen w-full bg-[#030014] overflow-hidden">
            {/* 3D Canvas */}
            <div className="absolute inset-0">
                <Canvas shadows dpr={[1, 2]}>
                    <Suspense fallback={null}>
                        <Scene />
                    </Suspense>
                </Canvas>
            </div>

            {/* UI Overlay */}
            <div className="absolute inset-0 pointer-events-none">
                {/* Top Navigation */}
                <div className="absolute top-0 left-0 right-0 p-6 flex justify-between items-center pointer-events-auto">
                    <Link
                        href="/"
                        className="flex items-center gap-2 px-4 py-2 bg-white/5 backdrop-blur-md rounded-full border border-white/10 hover:bg-white/10 transition-all"
                    >
                        <ArrowLeft size={18} className="text-white" />
                        <span className="text-white text-sm font-medium">Back</span>
                    </Link>

                    <div className="flex items-center gap-3">
                        <span className="text-[#ec4899] text-sm font-bold tracking-widest">
                            K.N.A.
                        </span>
                        <span className="text-white/50">|</span>
                        <span className="text-white/70 text-sm">INTER PHARMA</span>
                    </div>
                </div>

                {/* Hero Text - Center */}
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
                    {/* Subtitle */}
                    <div className="flex items-center gap-2 mb-4">
                        <div className="h-px w-12 bg-gradient-to-r from-transparent to-[#ec4899]" />
                        <span className="text-[#ec4899] text-xs font-bold tracking-[0.3em] uppercase">
                            From Another World
                        </span>
                        <div className="h-px w-12 bg-gradient-to-l from-transparent to-[#ec4899]" />
                    </div>

                    {/* Main Title */}
                    <h1 className="text-5xl md:text-7xl lg:text-8xl font-black text-white tracking-tight mb-4">
                        <span className="bg-gradient-to-r from-white via-white to-[#a78bfa] bg-clip-text text-transparent">
                            KNA
                        </span>
                        <span className="text-[#ec4899]"> PRODUCT</span>
                    </h1>

                    {/* Tagline */}
                    <p className="text-white/60 text-lg md:text-xl max-w-xl mb-8 font-light">
                        Technology from the future, engineered for{" "}
                        <span className="text-[#06b6d4] font-medium">precision</span>,{" "}
                        <span className="text-[#8b5cf6] font-medium">science</span>, and{" "}
                        <span className="text-[#ec4899] font-medium">perfection</span>.
                    </p>

                    {/* Feature Badges */}
                    <div className="flex flex-wrap justify-center gap-4 mb-10">
                        <div className="flex items-center gap-2 px-4 py-2 bg-white/5 backdrop-blur-md rounded-full border border-white/10">
                            <Sparkles size={16} className="text-[#ec4899]" />
                            <span className="text-white/80 text-sm">Luxury Sci-Fi</span>
                        </div>
                        <div className="flex items-center gap-2 px-4 py-2 bg-white/5 backdrop-blur-md rounded-full border border-white/10">
                            <Atom size={16} className="text-[#8b5cf6]" />
                            <span className="text-white/80 text-sm">High-Tech Formula</span>
                        </div>
                        <div className="flex items-center gap-2 px-4 py-2 bg-white/5 backdrop-blur-md rounded-full border border-white/10">
                            <Zap size={16} className="text-[#06b6d4]" />
                            <span className="text-white/80 text-sm">Medical Grade</span>
                        </div>
                    </div>

                    {/* CTA Buttons */}
                    <div className="flex flex-col sm:flex-row gap-4 pointer-events-auto">
                        <button className="px-8 py-4 bg-gradient-to-r from-[#ec4899] to-[#8b5cf6] text-white font-bold rounded-full shadow-lg shadow-pink-500/25 hover:shadow-pink-500/40 hover:scale-105 transition-all">
                            Explore Products
                        </button>
                        <button className="px-8 py-4 bg-white/5 backdrop-blur-md text-white font-medium rounded-full border border-white/20 hover:bg-white/10 hover:border-white/30 transition-all">
                            Learn More
                        </button>
                    </div>
                </div>

                {/* Scroll Indicator */}
                <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 animate-bounce">
                    <span className="text-white/40 text-xs tracking-widest">SCROLL</span>
                    <ChevronDown size={20} className="text-white/40" />
                </div>

                {/* Side Decorations */}
                <div className="absolute left-6 top-1/2 -translate-y-1/2 hidden lg:flex flex-col gap-4">
                    <div className="w-px h-20 bg-gradient-to-b from-transparent via-[#ec4899] to-transparent" />
                    <div className="text-white/30 text-xs tracking-widest rotate-90 origin-center transform translate-x-[-20px]">
                        2026
                    </div>
                    <div className="w-px h-20 bg-gradient-to-b from-transparent via-[#8b5cf6] to-transparent" />
                </div>

                <div className="absolute right-6 top-1/2 -translate-y-1/2 hidden lg:flex flex-col gap-4">
                    <div className="w-px h-20 bg-gradient-to-b from-transparent via-[#06b6d4] to-transparent" />
                    <div className="text-white/30 text-xs tracking-widest rotate-[-90deg] origin-center transform translate-x-[20px]">
                        FUTURE
                    </div>
                    <div className="w-px h-20 bg-gradient-to-b from-transparent via-[#ec4899] to-transparent" />
                </div>
            </div>

            {/* Gradient Overlays for depth */}
            <div className="absolute inset-0 bg-gradient-to-t from-[#030014] via-transparent to-transparent opacity-50 pointer-events-none" />
            <div className="absolute inset-0 bg-gradient-to-b from-[#030014] via-transparent to-transparent opacity-30 pointer-events-none" />
        </div>
    );
}
