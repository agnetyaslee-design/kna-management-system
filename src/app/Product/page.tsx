"use client";

import React, { useRef, useMemo, Suspense, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Stars, PerspectiveCamera, useGLTF, useTexture } from "@react-three/drei";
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
                size={0.02}
                color="#94a3b8"
                transparent
                opacity={0.25}
                sizeAttenuation
            />
        </points>
    );
}

// ═══════════════════════════════════════════════════════════════════
// EARTH - Day View
// ═══════════════════════════════════════════════════════════════════
function Earth() {
    const meshRef = useRef<THREE.Mesh>(null!);
    const cloudsRef = useRef<THREE.Mesh>(null!);

    // Load Earth textures - Day version
    const [earthMap, cloudsMap] = useTexture([
        '/textures/earth.jpg',
        '/textures/clouds.png',
    ]);

    useFrame((state) => {
        const speed = state.clock.elapsedTime * 0.015;

        if (meshRef.current) {
            meshRef.current.rotation.y = speed;
        }
        // Clouds rotate slightly faster
        if (cloudsRef.current) {
            cloudsRef.current.rotation.y = speed * 1.1;
        }
    });

    return (
        <group>
            {/* Dark Earth Base */}
            <mesh ref={meshRef}>
                <sphereGeometry args={[5, 64, 64]} />
                <meshStandardMaterial
                    map={earthMap}
                    roughness={0.9}
                    metalness={0}
                    color="#ffffff"
                    emissive="#e2e8f0"
                    emissiveIntensity={0.08}
                />
            </mesh>

            {/* Subtle Clouds */}
            <mesh ref={cloudsRef} scale={1.015}>
                <sphereGeometry args={[5, 64, 64]} />
                <meshStandardMaterial
                    map={cloudsMap}
                    transparent
                    opacity={0.18}
                    depthWrite={false}
                    color="#e2e8f0"
                />
            </mesh>

            {/* Inner Atmosphere - Blue Glow */}
            <mesh scale={1.02}>
                <sphereGeometry args={[5, 32, 32]} />
                <meshBasicMaterial
                    color="#0ea5e9"
                    transparent
                    opacity={0.05}
                    side={THREE.BackSide}
                />
            </mesh>

            {/* Middle Atmosphere - Cyan Glow */}
            <mesh scale={1.06}>
                <sphereGeometry args={[5, 32, 32]} />
                <meshBasicMaterial
                    color="#06b6d4"
                    transparent
                    opacity={0.035}
                    side={THREE.BackSide}
                />
            </mesh>

            {/* Outer Atmosphere - Purple Glow */}
            <mesh scale={1.12}>
                <sphereGeometry args={[5, 32, 32]} />
                <meshBasicMaterial
                    color="#38bdf8"
                    transparent
                    opacity={0.025}
                    side={THREE.BackSide}
                />
            </mesh>

            {/* Space Glow - Pink accent */}
            <mesh scale={1.2}>
                <sphereGeometry args={[5, 32, 32]} />
                <meshBasicMaterial
                    color="#fb923c"
                    transparent
                    opacity={0.015}
                    side={THREE.BackSide}
                />
            </mesh>
        </group>
    );
}

// ═══════════════════════════════════════════════════════════════════
// ORBITING PRODUCT CONFIGURATION
// ═══════════════════════════════════════════════════════════════════
const orbitingProducts = [
    {
        id: 1,
        name: "HYABELL",
        category: "Dermal Filler",
        accentColor: "#f97316",
        ringColor: "#fb7185",
        phaseOffset: 0,
        modelPath: "/models/hayabell.glb",
    },
    {
        id: 2,
        name: "NeoFilera",
        category: "Bio-Filler",
        accentColor: "#22c55e",
        ringColor: "#14b8a6",
        phaseOffset: Math.PI / 2,
        modelPath: "/models/Neofilera.glb",
    },
    {
        id: 3,
        name: "Meteora Thread",
        category: "Thread Lift",
        accentColor: "#38bdf8",
        ringColor: "#0ea5e9",
        phaseOffset: Math.PI,
        modelPath: "/models/mateora.glb",
    },
    {
        id: 4,
        name: "Variofill",
        category: "Volume Filler",
        accentColor: "#facc15",
        ringColor: "#f59e0b",
        phaseOffset: (3 * Math.PI) / 2,
        modelPath: "/models/variofill.glb",
    },
];

// ═══════════════════════════════════════════════════════════════════
// PRODUCT 3D MODEL COMPONENT
// ═══════════════════════════════════════════════════════════════════
function ProductModel({ modelPath, modelRef }: { modelPath: string; modelRef: React.RefObject<THREE.Group> }) {
    const { scene } = useGLTF(modelPath);
    const clonedScene = useMemo(() => scene.clone(), [scene]);

    return <primitive ref={modelRef} object={clonedScene} />;
}

// ═══════════════════════════════════════════════════════════════════
// HERO PRODUCT - Orbiting around Earth + self rotation (Luxury)
// ═══════════════════════════════════════════════════════════════════
function OrbitingHeroProduct({
    earthPosition,
    orbitRadius = 7.2,
    orbitSpeed = 0.18,
    selfRotateSpeed = 0.35,
    phaseOffset = 0,
    accentColor = "#f97316",
    ringColor = "#06b6d4",
    productIndex = 0,
    modelPath = "",
    productName = "",
    productCategory = "",
}: {
    earthPosition: THREE.Vector3;
    orbitRadius?: number;
    orbitSpeed?: number;
    selfRotateSpeed?: number;
    phaseOffset?: number;
    accentColor?: string;
    ringColor?: string;
    productIndex?: number;
    modelPath?: string;
    productName?: string;
    productCategory?: string;
}) {
    const groupRef = useRef<THREE.Group>(null!);
    const modelRef = useRef<THREE.Group>(null!);

    useFrame((state) => {
        const t = state.clock.elapsedTime;

        // วงโคจรแบบนุ่ม ๆ + ยกสูงจากโลกเล็กน้อย + phaseOffset
        const x = Math.cos(t * orbitSpeed + phaseOffset) * orbitRadius;
        const z = Math.sin(t * orbitSpeed + phaseOffset) * orbitRadius;
        const y = Math.sin(t * orbitSpeed * 0.9 + phaseOffset) * 0.5;

        if (groupRef.current) {
            groupRef.current.position.set(
                earthPosition.x + x,
                earthPosition.y + -0.2 + y,
                earthPosition.z + z
            );

            // หันหน้าเข้าหาศูนย์กลางโลก
            groupRef.current.lookAt(earthPosition.x + -1, earthPosition.y + 1.0, earthPosition.z + -0);
        }

        // Animate the 3D model
        if (modelRef.current) {
            modelRef.current.rotation.y += 0.01 * selfRotateSpeed;
            const scale = 1 + Math.sin(t * 0.7 + productIndex) * 0.015;
            modelRef.current.scale.setScalar(scale);
        }
    });

    // Base scale for the 3D model
    const modelScale = 2.5;

    return (
        <group ref={groupRef}>
            {/* Product-specific lighting */}
            <pointLight
                position={[0, 2, 2]}
                intensity={3}
                color={accentColor}
                distance={8}
            />
            <pointLight
                position={[0, -1, 1]}
                intensity={2}
                color={ringColor}
                distance={6}
            />
            <pointLight
                position={[2, 0, 0]}
                intensity={1.5}
                color="#ffffff"
                distance={5}
            />

            {/* Real 3D Product Model - Scaled up */}
            <group scale={[modelScale, modelScale, modelScale]}>
                <Suspense fallback={
                    <mesh>
                        <boxGeometry args={[1, 1, 1]} />
                        <meshBasicMaterial color={accentColor} wireframe />
                    </mesh>
                }>
                    <ProductModel modelPath={modelPath} modelRef={modelRef} />
                </Suspense>
            </group>

            {/* Glowing Ring Effect around product - Larger */}
            <mesh position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[3, 0.03, 16, 100]} />
                <meshBasicMaterial color={ringColor} transparent opacity={0.6} />
            </mesh>

            {/* Outer glow ring - Larger */}
            <mesh position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[3.5, 0.02, 16, 100]} />
                <meshBasicMaterial color={accentColor} transparent opacity={0.4} />
            </mesh>

            {/* Inner accent ring */}
            <mesh position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[2.5, 0.015, 16, 100]} />
                <meshBasicMaterial color="#ffffff" transparent opacity={0.2} />
            </mesh>
        </group>
    );
}

// ═══════════════════════════════════════════════════════════════════
// LIGHTING SETUP - Brighter Cinematic Lighting
// ═══════════════════════════════════════════════════════════════════
function LightingSetup() {
    return (
        <>
            {/* Main Key Light - Brighter */}
            <spotLight
                position={[5, 5, 5]}
                angle={0.4}
                penumbra={1}
                intensity={2.6}
                color="#ffffff"
                castShadow
            />

            {/* Fill Light - Brighter Cyan */}
            <spotLight
                position={[-5, 3, -5]}
                angle={0.5}
                penumbra={0.5}
                intensity={1.6}
                color="#bae6fd"
            />

            {/* Accent Lights - More Intense */}
            <pointLight position={[-3, 2, 5]} intensity={1.1} color="#22c55e" />
            <pointLight position={[3, -2, 3]} intensity={1.2} color="#f97316" />
            <pointLight position={[0, 5, 0]} intensity={1.2} color="#ffffff" />

            {/* Ambient Light - Much Brighter */}
            <ambientLight intensity={0.8} color="#f8fafc" />

            {/* Hemisphere Light for overall brightness */}
            <hemisphereLight intensity={0.7} color="#cbd5f5" groundColor="#e2e8f0" />
        </>
    );
}

// ═══════════════════════════════════════════════════════════════════
// MAIN SCENE
// ═══════════════════════════════════════════════════════════════════
function Scene() {
    // ปรับตำแหน่งโลกให้อยู่ต่ำลง
    const earthPos = useMemo(() => new THREE.Vector3(0, 0, -5), []);

    return (
        <>
            <PerspectiveCamera makeDefault position={[0, 0, 12]} fov={50} />

            {/* ปิด autoRotate กล้อง เพื่อให้ motion หลักเป็น product orbit */}
            <OrbitControls
                enableZoom={false}
                enablePan={false}
                autoRotate={false}
                maxPolarAngle={Math.PI / 1.8}
                minPolarAngle={Math.PI / 2.5}
            />

            {/* Background - Brighter */}
            <color attach="background" args={["#f8fafc"]} />
            <fog attach="fog" args={["#e2e8f0", 18, 65]} />
            <Stars
                radius={90}
                depth={45}
                count={1200}
                factor={2}
                saturation={0}
                fade
                speed={0.6}
            />

            {/* Cosmic Dust */}
            <CosmicParticles count={1400} />

            {/* Earth */}
            <group position={[earthPos.x, earthPos.y, earthPos.z]}>
                <Earth />
            </group>

            {/* 4 Orbiting Products with Real 3D Models - Slow, elegant motion */}
            {orbitingProducts.map((product, index) => (
                <OrbitingHeroProduct
                    key={product.id}
                    earthPosition={earthPos}
                    orbitRadius={9}
                    orbitSpeed={0.06}
                    phaseOffset={product.phaseOffset}
                    accentColor={product.accentColor}
                    ringColor={product.ringColor}
                    productIndex={index}
                    modelPath={product.modelPath}
                    productName={product.name}
                    productCategory={product.category}
                />
            ))}

            {/* Lights */}
            <LightingSetup />
        </>
    );
}

// ═══════════════════════════════════════════════════════════════════
// PRODUCT DATA
// ═══════════════════════════════════════════════════════════════════
const products = [
    {
        id: 1,
        name: "HYABELL",
        tagline: "Premium Hyaluronic Acid Filler",
        description: "Multi-density HA line tailored for lips, fine lines, deep folds, and sculpting.",
        features: [
            "Meso HA 12.8 mg/ml",
            "Lips Crosslinked HA 12 mg/ml",
            "Basic Crosslinked HA 16 mg/ml",
            "Deep Crosslinked HA 20 mg/ml",
            "Ultra Crosslinked HA 24 mg/ml",
        ],
        gradient: "from-[#f97316] to-[#fb7185]",
        accentColor: "#f97316",
        ringColor: "#fb7185",
        icon: "💎",
        category: "Dermal Filler",
        status: "Active",
        modelPath: "/models/hayabell.glb",
        phaseOffset: 0,
        modelScale: 2.5,
        highlights: [
            "Range-based selection: lips, fine lines, deep folds, volume",
            "Made in Germany + CE 0297",
            "Professional-only medical use",
        ],
        specs: [
            { label: "Application", value: "Facial correction (moderate to deep) + lip shaping" },
            { label: "Profile", value: "Crosslinked HA 12 to 24 mg/ml; Meso HA 12.8 mg/ml" },
            { label: "Finish", value: "Natural-looking correction; soft-to-firm by variant" },
        ],
    },
    {
        id: 2,
        name: "NeoFilera",
        tagline: "Next-Generation Bio-Filler",
        description: "PDLLA + CMC biostimulator with spherical particles for volumizing and rejuvenation.",
        features: ["PDLLA 150 mg", "CMC 50 mg", "Face + body protocols"],
        gradient: "from-[#22c55e] to-[#14b8a6]",
        accentColor: "#22c55e",
        ringColor: "#14b8a6",
        icon: "🧬",
        category: "Bio-Filler",
        status: "Active",
        modelPath: "/models/Neofilera.glb",
        phaseOffset: Math.PI / 2,
        modelScale: 2.4,
        highlights: [
            "Collagen synthesis biostimulator concept",
            "Spherical particle, compact dispersion",
            "Flexible protocols for face and body",
        ],
        specs: [
            { label: "Application", value: "Volumizing, skin rejuvenation, body protocols" },
            { label: "Profile", value: "PDLLA 150 mg + CMC 50 mg" },
            { label: "Finish", value: "Progressive improvement + volume support" },
        ],
    },
    {
        id: 3,
        name: "Meteora Thread",
        tagline: "PDO Lifting Technology",
        description: "Premium PDO lifting thread with 360-degree barbs and ELSA dual-barb design.",
        features: ["360-degree barbs", "ELSA dual-barb tech", "TFDA approval"],
        gradient: "from-[#38bdf8] to-[#0ea5e9]",
        accentColor: "#38bdf8",
        ringColor: "#0ea5e9",
        icon: "✨",
        category: "Thread Lift",
        status: "Limited",
        modelPath: "/models/mateora.glb",
        phaseOffset: Math.PI,
        modelScale: 2.7,
        highlights: [
            "360-degree bidirectional barbs for full-direction lift",
            "ELSA technology: anchor + traction in one thread",
            "Patented design + TFDA approval (brand-stated)",
        ],
        specs: [
            { label: "Application", value: "Thread lifting, contour support (V-line, mid-face)" },
            { label: "Profile", value: "Medical-grade PDO + patented one-piece molding" },
            { label: "Finish", value: "Immediate contour + longer-lasting support (brand-stated)" },
        ],
    },
    {
        id: 4,
        name: "Variofill",
        tagline: "Versatile Volume Solution",
        description: "HA filler dedicated to gluteal augmentation for volume, shape, and contour.",
        features: ["10 ml syringe", "33 mg/ml crosslinked HA", "Made in Germany + CE"],
        gradient: "from-[#facc15] to-[#f59e0b]",
        accentColor: "#facc15",
        ringColor: "#f59e0b",
        icon: "⚡",
        category: "Volume Filler",
        status: "Active",
        modelPath: "/models/variofill.glb",
        phaseOffset: (3 * Math.PI) / 2,
        modelScale: 2.6,
        highlights: [
            "Gluteal augmentation-dedicated volume + contour",
            "High volume 10 ml syringe, 33 mg/ml crosslinked HA",
            "Made in Germany + CE",
        ],
        specs: [
            { label: "Application", value: "Gluteal augmentation / buttocks shaping" },
            { label: "Profile", value: "10 ml syringe, 33 mg/ml crosslinked HA (non-animal)" },
            { label: "Finish", value: "Soft feel + duration up to 24 months (brand follow-up)" },
        ],
    }
];

type ProductInfo = (typeof products)[number];

// ═══════════════════════════════════════════════════════════════════
// PRODUCT CARD COMPONENT
// ═══════════════════════════════════════════════════════════════════
function ProductCard({ product, index }: { product: ProductInfo; index: number }) {
    return (
        <div
            className="group relative"
            style={{ animationDelay: `${index * 150}ms` }}
        >
            {/* Glow Effect */}
            <div
                className={`absolute -inset-1 bg-gradient-to-r ${product.gradient} rounded-3xl blur-xl opacity-0 group-hover:opacity-40 transition-all duration-500`}
            />

            {/* Card */}
            <div className="relative bg-white/90 backdrop-blur-xl rounded-3xl border border-slate-200/70 overflow-hidden hover:border-slate-300 transition-all duration-500 hover:transform hover:scale-[1.02]">
                {/* Header */}
                <div className={`relative h-48 bg-gradient-to-br ${product.gradient} p-6 overflow-hidden`}>
                    {/* Decorative Elements */}
                    <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full blur-2xl transform translate-x-16 -translate-y-16" />
                    <div className="absolute bottom-0 left-0 w-24 h-24 bg-black/20 rounded-full blur-xl transform -translate-x-12 translate-y-12" />

                    {/* Category Badge */}
                    <div className="absolute top-4 left-4">
                        <span className="px-3 py-1 bg-white/70 backdrop-blur-md rounded-full text-slate-800 text-xs font-medium">
                            {product.category}
                        </span>
                    </div>

                    {/* Status Badge */}
                    <div className="absolute top-4 right-4">
                        <span className={`px-2 py-1 rounded-full text-xs font-bold ${product.status === 'Active' ? 'bg-green-100 text-green-700 border border-green-200' :
                            product.status === 'Limited' ? 'bg-yellow-100 text-yellow-700 border border-yellow-200' :
                                'bg-blue-100 text-blue-700 border border-blue-200'
                            }`}>
                            {product.status}
                        </span>
                    </div>

                    {/* Icon */}
                    <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
                        <span className="text-6xl filter drop-shadow-lg group-hover:scale-125 transition-transform duration-500 block">
                            {product.icon}
                        </span>
                    </div>

                    {/* Floating Particles */}
                    <div className="absolute top-8 right-8 w-2 h-2 bg-white/40 rounded-full animate-pulse" />
                    <div className="absolute bottom-12 right-12 w-1.5 h-1.5 bg-white/30 rounded-full animate-pulse" style={{ animationDelay: '0.5s' }} />
                    <div className="absolute top-16 right-20 w-1 h-1 bg-white/50 rounded-full animate-pulse" style={{ animationDelay: '1s' }} />
                </div>

                {/* Content */}
                <div className="p-6">
                    {/* Product Name */}
                    <h3 className="text-2xl font-bold text-slate-900 mb-1 group-hover:text-transparent group-hover:bg-clip-text group-hover:bg-gradient-to-r group-hover:from-slate-900 group-hover:to-slate-500 transition-all">
                        {product.name}
                    </h3>

                    {/* Tagline */}
                    <p className="text-sm font-medium mb-3" style={{ color: product.accentColor }}>
                        {product.tagline}
                    </p>

                    {/* Description */}
                    <p className="text-slate-600 text-sm leading-relaxed mb-4">
                        {product.description}
                    </p>

                    {/* Features */}
                    <div className="flex flex-wrap gap-2 mb-6">
                        {product.features.map((feature, i) => (
                            <span
                                key={i}
                                className="px-3 py-1 bg-slate-50 rounded-full text-slate-600 text-xs border border-slate-200"
                            >
                                {feature}
                            </span>
                        ))}
                    </div>

                    {/* CTA Button */}
                    <button
                        className={`w-full py-3 bg-gradient-to-r ${product.gradient} text-white font-semibold rounded-xl opacity-90 hover:opacity-100 hover:shadow-lg transition-all duration-300`}
                        style={{ boxShadow: `0 10px 40px -10px ${product.accentColor}50` }}
                    >
                        View Details
                    </button>
                </div>
            </div>
        </div>
    );
}

// ═══════════════════════════════════════════════════════════════════
// PRODUCT SHOWCASE - Interactive 3D Viewer
// ═══════════════════════════════════════════════════════════════════
function ProductStage({ product }: { product: ProductInfo }) {
    const groupRef = useRef<THREE.Group>(null!);
    const { scene } = useGLTF(product.modelPath);
    const clonedScene = useMemo(() => scene.clone(), [scene]);

    useFrame((state) => {
        const t = state.clock.elapsedTime;
        if (groupRef.current) {
            groupRef.current.rotation.y = t * 0.5;
            groupRef.current.rotation.x = Math.sin(t * 0.3) * 0.08;
            groupRef.current.position.y = Math.sin(t * 0.8) * 0.2;
        }
    });

    const scale = product.modelScale || 2.5;
    const ringColor = product.ringColor || product.accentColor;

    return (
        <>
            <color attach="background" args={["#f8fafc"]} />
            <ambientLight intensity={1.32} color="#ffffff" />
            <directionalLight position={[5, 8, 10]} intensity={2.42} color="#ffffff" />
            <directionalLight position={[-6, 4, -6]} intensity={1.21} color="#f8fafc" />
            <pointLight position={[-4, -2, 2]} intensity={1.43} color={product.accentColor} />
            <pointLight position={[3, -1, -4]} intensity={1.21} color={ringColor} />
            <hemisphereLight intensity={0.66} color="#ffffff" groundColor="#e2e8f0" />

            <group ref={groupRef} scale={[scale, scale, scale]}>
                <primitive object={clonedScene} />
            </group>

            <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, -1.4, 0]}>
                <torusGeometry args={[2.4, 0.05, 24, 160]} />
                <meshBasicMaterial color={ringColor} transparent opacity={0.55} />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, -1.4, 0]}>
                <torusGeometry args={[3.05, 0.02, 20, 160]} />
                <meshBasicMaterial color="#ffffff" transparent opacity={0.2} />
            </mesh>
        </>
    );
}

function ProductShowcase() {
    const [activeId, setActiveId] = useState(products[0].id);
    const activeProduct = useMemo(
        () => products.find((p) => p.id === activeId) || products[0],
        [activeId]
    );

    return (
        <section id="showcase" className="relative py-24 px-6 lg:px-12 bg-gradient-to-b from-white via-[#f8fafc] to-[#eef2ff]">
            <div className="absolute inset-0 pointer-events-none">
                <div className="absolute -top-20 left-1/2 h-[420px] w-[420px] -translate-x-1/2 rounded-full bg-[#22c55e]/10 blur-[140px]" />
                <div className="absolute -bottom-24 right-10 h-[360px] w-[360px] rounded-full bg-[#f97316]/10 blur-[140px]" />
            </div>

            <div className="relative max-w-7xl mx-auto grid lg:grid-cols-[1.1fr_0.9fr] gap-10 items-center">
                <div className="relative rounded-[32px] border border-slate-200/70 bg-white/80 p-1 backdrop-blur-xl">
                    <div className="relative h-[420px] lg:h-[520px] rounded-[28px] overflow-hidden">
                        <Canvas shadows dpr={[1, 2]}>
                            <Suspense fallback={null}>
                                <ProductStage key={activeProduct.id} product={activeProduct} />
                                <OrbitControls enablePan={false} enableZoom={false} autoRotate={false} />
                            </Suspense>
                        </Canvas>

                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#ffffff]/90 via-transparent to-transparent" />
                        <div className="pointer-events-none absolute bottom-6 left-6 right-6">
                            <div className="text-xs uppercase tracking-[0.3em] text-slate-500">Active Product</div>
                            <div className="mt-2 flex items-center gap-3">
                                <span className="text-3xl font-black text-slate-900">{activeProduct.name}</span>
                                <span
                                    className="rounded-full px-3 py-1 text-xs font-semibold"
                                    style={{ color: activeProduct.accentColor, background: `${activeProduct.accentColor}22` }}
                                >
                                    {activeProduct.category}
                                </span>
                            </div>
                            <div className="mt-2 text-sm text-slate-600">{activeProduct.tagline}</div>
                        </div>
                    </div>
                </div>

                <div className="space-y-6">
                    <div>
                        <div className="text-xs uppercase tracking-[0.3em] text-slate-500">Product Console</div>
                        <h3 className="mt-3 text-3xl font-black text-slate-900">
                            3D Showcase Console
                        </h3>
                        <p className="mt-2 text-slate-600">
                            Rotate, compare, and spotlight each product with a dedicated 3D focus stage.
                        </p>
                    </div>

                    <div className="grid gap-3">
                        {products.map((product) => {
                            const isActive = product.id === activeProduct.id;
                            return (
                                <button
                                    key={product.id}
                                    onClick={() => setActiveId(product.id)}
                                    className={[
                                        "group flex items-center justify-between rounded-2xl border px-4 py-3 text-left transition-all",
                                        isActive
                                            ? "border-slate-300 bg-white shadow-lg"
                                            : "border-slate-200 bg-white/70 hover:bg-white hover:border-slate-300",
                                    ].join(" ")}
                                    style={isActive ? { boxShadow: `0 16px 40px -20px ${product.accentColor}80` } : undefined}
                                >
                                    <div>
                                        <div className="text-sm font-semibold text-slate-900">{product.name}</div>
                                        <div className="text-xs text-slate-500">{product.tagline}</div>
                                    </div>
                                    <span
                                        className="rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-widest"
                                        style={{ color: product.accentColor, background: `${product.accentColor}22` }}
                                    >
                                        {product.status}
                                    </span>
                                </button>
                            );
                        })}
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                        {activeProduct.highlights.map((highlight, idx) => (
                            <div key={idx} className="rounded-2xl border border-slate-200/70 bg-white/80 p-4">
                                <div className="text-xs uppercase tracking-[0.2em] text-slate-500">Highlight</div>
                                <div className="mt-2 text-sm font-semibold text-slate-900">{highlight}</div>
                            </div>
                        ))}
                    </div>

                    <div className="rounded-2xl border border-slate-200/70 bg-white/80 p-5">
                        <div className="text-xs uppercase tracking-[0.2em] text-slate-500">Specifications</div>
                        <div className="mt-4 grid gap-3 sm:grid-cols-3">
                            {activeProduct.specs.map((spec, idx) => (
                                <div key={idx} className="rounded-xl border border-slate-200/70 bg-white/80 p-3">
                                    <div className="text-[10px] uppercase tracking-[0.2em] text-slate-500">
                                        {spec.label}
                                    </div>
                                    <div className="mt-2 text-sm font-semibold text-slate-900">
                                        {spec.value}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="flex flex-wrap gap-3">
                        <button
                            className="px-6 py-3 rounded-full text-white font-semibold transition-all"
                            style={{
                                background: `linear-gradient(135deg, ${activeProduct.accentColor}, ${activeProduct.ringColor || activeProduct.accentColor})`,
                                boxShadow: `0 20px 40px -20px ${activeProduct.accentColor}aa`,
                            }}
                        >
                            Request Product Kit
                        </button>
                        <button className="px-6 py-3 rounded-full border border-slate-300 text-slate-700 hover:text-slate-900 hover:border-slate-400 transition-all">
                            Download Brochure
                        </button>
                    </div>
                </div>
            </div>
        </section>
    );
}

// ═══════════════════════════════════════════════════════════════════
// PRODUCT PAGE COMPONENT
// ═══════════════════════════════════════════════════════════════════
export default function ProductPage() {
    return (
        <div className="relative min-h-screen w-full bg-gradient-to-b from-[#f8fafc] via-white to-[#eef2ff] overflow-x-hidden">
            <div
                className="pointer-events-none absolute inset-0 opacity-[0.06]"
                style={{
                    backgroundImage: "url('/logo/logo-kna.png')",
                    backgroundRepeat: "repeat",
                    backgroundSize: "180px auto",
                    backgroundPosition: "center",
                }}
            />
            {/* ═══════════════════════════════════════════════════════════════════
                HERO SECTION
            ═══════════════════════════════════════════════════════════════════ */}
            <section className="relative h-screen w-full">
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
                    <div className="absolute top-0 left-0 right-0 p-6 flex justify-between items-center pointer-events-auto z-50">
                        <Link
                            href="/"
                            className="flex items-center gap-2 px-4 py-2 bg-white/80 backdrop-blur-md rounded-full border border-slate-200/80 hover:bg-white transition-all"
                        >
                            <ArrowLeft size={18} className="text-slate-700" />
                            <span className="text-slate-700 text-sm font-medium">Back</span>
                        </Link>

                        <div className="flex items-center gap-3">
                            <span className="text-[#f97316] text-sm font-bold tracking-widest">
                                K.N.A.
                            </span>
                            <span className="text-slate-400">|</span>
                            <span className="text-slate-600 text-sm">INTER PHARMA</span>
                        </div>
                    </div>

                    {/* Hero Text - Center */}
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
                        {/* Subtitle */}
                        <div className="flex items-center gap-2 mb-4">
                            <div className="h-px w-12 bg-gradient-to-r from-transparent to-[#f97316]" />
                            <span className="text-[#f97316] text-xs font-bold tracking-[0.3em] uppercase">
                                From Another World
                            </span>
                            <div className="h-px w-12 bg-gradient-to-l from-transparent to-[#f97316]" />
                        </div>

                        {/* Main Title */}
                        <h1 className="text-5xl md:text-7xl lg:text-8xl font-black text-slate-900 tracking-tight mb-4">
                            <span className="bg-gradient-to-r from-slate-900 via-slate-700 to-[#38bdf8] bg-clip-text text-transparent">
                                KNA
                            </span>
                            <span className="text-[#f97316]"> PRODUCT</span>
                        </h1>

                        {/* Tagline */}
                        <p className="text-slate-600 text-lg md:text-xl max-w-xl mb-3 font-light">
                            Technology from the future, engineered for{" "}
                            <span className="text-[#38bdf8] font-medium">precision</span>,{" "}
                            <span className="text-[#22c55e] font-medium">science</span>, and{" "}
                            <span className="text-[#f97316] font-medium">perfection</span>.
                        </p>

                        {/* Trust Line - Medical Credibility */}
                        <p className="text-slate-500 text-sm mb-8 tracking-wide">
                            Trusted by medical professionals worldwide
                        </p>

                        {/* Feature Badges */}
                        <div className="flex flex-wrap justify-center gap-4 mb-10">
                            <div className="flex items-center gap-2 px-4 py-2 bg-white/80 backdrop-blur-md rounded-full border border-slate-200">
                                <Sparkles size={16} className="text-[#f97316]" />
                                <span className="text-slate-700 text-sm">CE Certified</span>
                            </div>
                            <div className="flex items-center gap-2 px-4 py-2 bg-white/80 backdrop-blur-md rounded-full border border-slate-200">
                                <Atom size={16} className="text-[#22c55e]" />
                                <span className="text-slate-700 text-sm">Clinical Grade</span>
                            </div>
                            <div className="flex items-center gap-2 px-4 py-2 bg-white/80 backdrop-blur-md rounded-full border border-slate-200">
                                <Zap size={16} className="text-[#06b6d4]" />
                                <span className="text-slate-700 text-sm">Lab Tested</span>
                            </div>
                        </div>

                        {/* CTA Buttons - Enterprise focused */}
                        <div className="flex flex-col sm:flex-row gap-4 pointer-events-auto">
                            <a
                                href="#showcase"
                                className="px-8 py-4 bg-gradient-to-r from-[#f97316] to-[#22c55e] text-white font-bold rounded-full shadow-lg shadow-orange-500/25 hover:shadow-orange-500/40 hover:scale-105 transition-all"
                            >
                                Explore Products
                            </a>
                            <button className="px-8 py-4 bg-white/80 backdrop-blur-md text-slate-700 font-medium rounded-full border border-slate-300 hover:bg-white hover:border-slate-400 transition-all">
                                Clinical Documentation
                            </button>
                        </div>
                    </div>

                    {/* Scroll Indicator */}
                    <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 animate-bounce">
                        <span className="text-slate-400 text-xs tracking-widest">SCROLL</span>
                        <ChevronDown size={20} className="text-slate-400" />
                    </div>

                    {/* Side Decorations */}
                    <div className="absolute left-6 top-1/2 -translate-y-1/2 hidden lg:flex flex-col gap-4">
                        <div className="w-px h-20 bg-gradient-to-b from-transparent via-[#f97316] to-transparent" />
                        <div className="text-slate-400 text-xs tracking-widest rotate-90 origin-center transform translate-x-[-20px]">
                            2026
                        </div>
                        <div className="w-px h-20 bg-gradient-to-b from-transparent via-[#22c55e] to-transparent" />
                    </div>

                    <div className="absolute right-6 top-1/2 -translate-y-1/2 hidden lg:flex flex-col gap-4">
                        <div className="w-px h-20 bg-gradient-to-b from-transparent via-[#06b6d4] to-transparent" />
                        <div className="text-slate-400 text-xs tracking-widest rotate-[-90deg] origin-center transform translate-x-[20px]">
                            FUTURE
                        </div>
                        <div className="w-px h-20 bg-gradient-to-b from-transparent via-[#f97316] to-transparent" />
                    </div>
                </div>

                {/* Gradient Overlays for depth */}
                <div className="absolute inset-0 bg-gradient-to-t from-white via-transparent to-transparent opacity-80 pointer-events-none" />
                <div className="absolute inset-0 bg-gradient-to-b from-white via-transparent to-transparent opacity-60 pointer-events-none" />
            </section>

            {/* ═══════════════════════════════════════════════════════════════════
                PRODUCT SHOWCASE - Hero 3D Console
            ═══════════════════════════════════════════════════════════════════ */}
            <ProductShowcase />

            {/* ═══════════════════════════════════════════════════════════════════
                MEDICAL PROOF LAYER - Building Credibility
            ═══════════════════════════════════════════════════════════════════ */}
            <section className="relative py-16 px-6 lg:px-12 bg-gradient-to-b from-[#f8fafc] via-white to-[#eef2ff]">
                <div className="max-w-6xl mx-auto">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                        {/* CE Certification */}
                        <div className="text-center p-6 bg-white backdrop-blur-md rounded-2xl border border-slate-200 hover:border-slate-300 transition-all">
                            <div className="w-12 h-12 mx-auto mb-4 bg-gradient-to-br from-[#f97316] to-[#fb7185] rounded-xl flex items-center justify-center">
                                <span className="text-2xl">🏆</span>
                            </div>
                            <h3 className="text-slate-900 font-bold text-sm mb-1">CE Certified</h3>
                            <p className="text-slate-500 text-xs">European Conformity</p>
                        </div>

                        {/* Research Standards */}
                        <div className="text-center p-6 bg-white backdrop-blur-md rounded-2xl border border-slate-200 hover:border-slate-300 transition-all">
                            <div className="w-12 h-12 mx-auto mb-4 bg-gradient-to-br from-[#22c55e] to-[#14b8a6] rounded-xl flex items-center justify-center">
                                <span className="text-2xl">🔬</span>
                            </div>
                            <h3 className="text-slate-900 font-bold text-sm mb-1">Lab Tested</h3>
                            <p className="text-slate-500 text-xs">Research Grade</p>
                        </div>

                        {/* Clinical Environment */}
                        <div className="text-center p-6 bg-white backdrop-blur-md rounded-2xl border border-slate-200 hover:border-slate-300 transition-all">
                            <div className="w-12 h-12 mx-auto mb-4 bg-gradient-to-br from-[#06b6d4] to-[#0891b2] rounded-xl flex items-center justify-center">
                                <span className="text-2xl">🏥</span>
                            </div>
                            <h3 className="text-slate-900 font-bold text-sm mb-1">Clinical Use</h3>
                            <p className="text-slate-500 text-xs">Medical Environment</p>
                        </div>

                        {/* Safety Compliance */}
                        <div className="text-center p-6 bg-white backdrop-blur-md rounded-2xl border border-slate-200 hover:border-slate-300 transition-all">
                            <div className="w-12 h-12 mx-auto mb-4 bg-gradient-to-br from-[#10b981] to-[#059669] rounded-xl flex items-center justify-center">
                                <span className="text-2xl">✅</span>
                            </div>
                            <h3 className="text-slate-900 font-bold text-sm mb-1">Safety First</h3>
                            <p className="text-slate-500 text-xs">Full Compliance</p>
                        </div>
                    </div>
                </div>
            </section>

            {/* ═══════════════════════════════════════════════════════════════════
                PRODUCT CATALOG SECTION
            ═══════════════════════════════════════════════════════════════════ */}
            <section id="products" className="relative py-24 px-6 lg:px-12 bg-white">
                {/* Background Effects */}
                <div className="absolute inset-0 overflow-hidden pointer-events-none">
                    <div className="absolute top-1/4 left-0 w-96 h-96 bg-[#f97316]/10 rounded-full blur-[120px]" />
                    <div className="absolute bottom-1/4 right-0 w-96 h-96 bg-[#22c55e]/10 rounded-full blur-[120px]" />
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-[#06b6d4]/5 rounded-full blur-[150px]" />
                </div>

                {/* Section Header */}
                <div className="relative text-center mb-16">
                    <div className="flex items-center justify-center gap-3 mb-4">
                        <div className="h-px w-16 bg-gradient-to-r from-transparent to-[#22c55e]" />
                        <Sparkles className="text-[#22c55e] w-5 h-5" />
                        <div className="h-px w-16 bg-gradient-to-l from-transparent to-[#22c55e]" />
                    </div>
                    <h2 className="text-4xl md:text-5xl lg:text-6xl font-black text-slate-900 mb-4">
                        Our{" "}
                        <span className="bg-gradient-to-r from-[#f97316] via-[#22c55e] to-[#38bdf8] bg-clip-text text-transparent">
                            Products
                        </span>
                    </h2>
                    <p className="text-slate-600 text-lg max-w-2xl mx-auto">
                        Discover our premium range of innovative aesthetic solutions,
                        crafted with cutting-edge technology and uncompromising quality.
                    </p>
                </div>

                {/* Product Grid */}
                <div className="relative max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    {products.map((product, index) => (
                        <ProductCard key={product.id} product={product} index={index} />
                    ))}
                </div>

                {/* Bottom CTA */}
                <div className="relative mt-16 text-center">
                    <div className="inline-flex flex-col sm:flex-row items-center gap-4 p-6 bg-white backdrop-blur-xl rounded-2xl border border-slate-200">
                        <div className="text-left">
                            <p className="text-slate-900 font-semibold">Need more information?</p>
                            <p className="text-slate-600 text-sm">Contact us for product details and pricing.</p>
                        </div>
                        <button className="px-6 py-3 bg-gradient-to-r from-[#f97316] to-[#22c55e] text-white font-semibold rounded-full hover:shadow-lg hover:shadow-orange-500/25 transition-all">
                            Contact Sales
                        </button>
                    </div>
                </div>
            </section>

            {/* ═══════════════════════════════════════════════════════════════════
                FOOTER
            ═══════════════════════════════════════════════════════════════════ */}
            <footer className="relative py-12 px-6 border-t border-slate-200">
                <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-4">
                    <div className="flex items-center gap-3">
                        <span className="text-[#f97316] font-bold tracking-widest">K.N.A.</span>
                        <span className="text-slate-400">|</span>
                        <span className="text-slate-600 text-sm">INTER PHARMA</span>
                    </div>
                    <p className="text-slate-400 text-sm">
                        © 2026 K.N.A. Inter Pharma. All rights reserved.
                    </p>
                </div>
            </footer>
        </div>
    );
}
