"use client";

import React, { useEffect, useState, useRef, Suspense, useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { 
  Float, Environment, MeshDistortMaterial, Text, Html, 
  useCursor, CameraControls, Stars, Sparkles, Grid, 
  TransformControls, RoundedBox
} from '@react-three/drei';
import * as THREE from 'three';
import { db } from "@/lib/firebase"; // ตรวจสอบ path ให้ถูกต้อง
import { collection, onSnapshot, query, orderBy } from 'firebase/firestore';
import { 
  Box, Users, Layers, Zap, Database, BarChart3, 
  MonitorPlay, ArrowLeft, Search, Mic, Plus
} from 'lucide-react';

// --- Types & Mock Data ---

type ViewMode = 'HUB' | 'KANBAN' | 'BUILDER' | 'ASSETS' | 'DASHBOARD';

const PROJECTS = [
  { id: 'p1', title: 'Neo Cat Launch', status: 'Active', color: '#ec4899' },
  { id: 'p2', title: 'KNA Rebrand', status: 'Planning', color: '#6366f1' },
  { id: 'p3', title: 'Summer Sale', status: 'Urgent', color: '#f59e0b' },
];

const ASSETS = Array.from({ length: 12 }).map((_, i) => ({
  id: `a${i}`, color: ['#3b82f6', '#10b981', '#f43f5e'][i % 3]
}));

// --- 3D Components ---

/**
 * AI Orb: ผู้ช่วยอัจฉริยะที่ลอยตามมุมกล้อง
 */
function AIOrb({ active }: { active: boolean }) {
  const [hovered, setHover] = useState(false);
  useCursor(hovered);

  return (
    <group position={[0, -2, 0]}> {/* Position relative to camera is handled by HUD logic usually, but here we place it in world for demo */}
      <Float speed={5} rotationIntensity={1} floatIntensity={1}>
        <mesh 
          onPointerOver={() => setHover(true)} 
          onPointerOut={() => setHover(false)}
          onClick={() => alert("AI: กำลังวิเคราะห์ Scene... แนะนำให้เพิ่มแสง Key Light อีก 10% ครับ")}
          scale={hovered ? 1.2 : 1}
        >
          <sphereGeometry args={[0.5, 64, 64]} />
          <MeshDistortMaterial 
            color={hovered ? "#06b6d4" : "#ffffff"} 
            emissive="#06b6d4"
            emissiveIntensity={hovered ? 2 : 0.5}
            speed={5} 
            distort={0.5} 
          />
        </mesh>
        {/* Holographic Ring */}
        <mesh rotation={[Math.PI / 2, 0, 0]} scale={1.5}>
           <ringGeometry args={[0.6, 0.62, 64]} />
           <meshBasicMaterial color="#06b6d4" transparent opacity={0.3} side={THREE.DoubleSide} />
        </mesh>
      </Float>
    </group>
  );
}

/**
 * HUB ZONE: ห้องควบคุมหลัก (Center)
 */
function HubZone({ onNavigate }: { onNavigate: (v: ViewMode) => void }) {
  return (
    <group position={[0, 0, 0]}>
      <Text position={[0, 4, 0]} fontSize={0.8} fontStyle="italic" color="white" anchorX="center">
        STUDIO HUB
      </Text>
      
      {/* Project Cards Carousel */}
      <group position={[0, 0, 0]}>
        {PROJECTS.map((p, i) => (
          <group key={p.id} position={[(i - 1) * 4, 0, 0]} onClick={() => onNavigate('KANBAN')}>
             <Float speed={2} rotationIntensity={0.1} floatIntensity={0.5}>
                <mesh 
                  onPointerOver={(e) => (document.body.style.cursor = 'pointer')} 
                  onPointerOut={(e) => (document.body.style.cursor = 'auto')}
                >
                  <boxGeometry args={[3, 4, 0.2]} />
                  <meshPhysicalMaterial color={p.color} roughness={0.1} metalness={0.8} transparent opacity={0.9} />
                </mesh>
                <Text position={[0, 0.5, 0.15]} fontSize={0.3} color="white" anchorX="center">{p.title}</Text>
                <Text position={[0, -0.5, 0.15]} fontSize={0.15} color="black" anchorX="center">{p.status}</Text>
             </Float>
          </group>
        ))}
      </group>

      {/* Shortcuts to other worlds */}
      <group position={[0, -4, 0]}>
         <Text position={[0, 0.5, 0]} fontSize={0.2} color="#94a3b8" anchorX="center">QUICK JUMP</Text>
         <group position={[-3, -1, 0]} onClick={() => onNavigate('BUILDER')}>
            <mesh><boxGeometry args={[2, 1, 0.1]} /><meshBasicMaterial color="#334155" /></mesh>
            <Text position={[0, 0, 0.1]} fontSize={0.15} color="white" anchorX="center">SCENE BUILDER</Text>
         </group>
         <group position={[0, -1, 0]} onClick={() => onNavigate('ASSETS')}>
            <mesh><boxGeometry args={[2, 1, 0.1]} /><meshBasicMaterial color="#334155" /></mesh>
            <Text position={[0, 0, 0.1]} fontSize={0.15} color="white" anchorX="center">ASSET VAULT</Text>
         </group>
         <group position={[3, -1, 0]} onClick={() => onNavigate('DASHBOARD')}>
            <mesh><boxGeometry args={[2, 1, 0.1]} /><meshBasicMaterial color="#334155" /></mesh>
            <Text position={[0, 0, 0.1]} fontSize={0.15} color="white" anchorX="center">PERFORMANCE</Text>
         </group>
      </group>
    </group>
  );
}

/**
 * KANBAN ZONE: โรงงานผลิต (Right Side)
 */
function KanbanZone() {
  const lanes = ['IDEA', 'SCENE', 'RENDER', 'DONE'];
  return (
    <group position={[40, 0, 0]}>
      <Text position={[0, 5, 0]} fontSize={1} color="#60a5fa" anchorX="center">3D KANBAN CORE</Text>
      
      {/* Lanes */}
      {lanes.map((lane, i) => (
        <group key={lane} position={[(i - 1.5) * 6, 0, 0]}>
           {/* Lane Tube */}
           <mesh position={[0, 0, -2]} rotation={[Math.PI/2, 0, 0]}>
              <cylinderGeometry args={[0.2, 0.2, 20]} />
              <meshBasicMaterial color="#1e293b" />
           </mesh>
           <Text position={[0, 3, 0]} fontSize={0.4} color="white" anchorX="center">{lane}</Text>
           
           {/* Mock Cards */}
           {Array.from({ length: 3 }).map((_, j) => (
              <Float key={j} speed={1} rotationIntensity={0.1} floatIntensity={0.2}>
                <group position={[0, 1.5 - (j * 2.5), 0]}>
                  <mesh>
                    <boxGeometry args={[4, 2, 0.2]} />
                    <meshStandardMaterial color="#334155" />
                  </mesh>
                  <mesh position={[-1.8, 0, 0.11]}>
                     <boxGeometry args={[0.1, 2, 0.01]} />
                     <meshBasicMaterial color={['#f472b6', '#22d3ee', '#facc15'][j % 3]} />
                  </mesh>
                  <Text position={[-1.5, 0.5, 0.15]} fontSize={0.25} color="white" anchorX="left">Task #{j + 1}</Text>
                  <Text position={[-1.5, -0.2, 0.15]} fontSize={0.15} color="#94a3b8" anchorX="left">Assigned to: Neo</Text>
                </group>
              </Float>
           ))}
        </group>
      ))}
    </group>
  );
}

/**
 * BUILDER ZONE: ห้องทดลอง (Left Side)
 */
function BuilderZone() {
  return (
    <group position={[-40, 0, 0]}>
       <Text position={[0, 5, 0]} fontSize={1} color="#f472b6" anchorX="center">SCENE BUILDER</Text>
       
       {/* Mock Viewport */}
       <mesh position={[0, 0, 0]}>
          <boxGeometry args={[16, 9, 0.5]} />
          <meshPhysicalMaterial color="#0f172a" metalness={0.5} roughness={0.2} transparent opacity={0.8} />
       </mesh>
       <Grid position={[0, -4.4, 0.3]} args={[16, 16]} cellSize={0.5} cellThickness={1} cellColor="#ec4899" sectionColor="#500724" fadeDistance={20} />
       
       {/* Mock Objects in Viewport */}
       <Float speed={2} rotationIntensity={0.5}>
          <mesh position={[0, 0, 2]}>
             <torusKnotGeometry args={[1, 0.3, 100, 16]} />
             <meshNormalMaterial />
          </mesh>
       </Float>

       {/* Floating Tools */}
       <group position={[-10, 0, 0]}>
          <Text position={[0, 4, 0]} fontSize={0.3} color="white">TOOLS</Text>
          {['Move', 'Rotate', 'Scale', 'Light', 'Cam'].map((t, i) => (
             <mesh key={t} position={[0, 3 - i, 0]}>
                <boxGeometry args={[2, 0.8, 0.1]} />
                <meshStandardMaterial color="#334155" />
             </mesh>
          ))}
       </group>
    </group>
  );
}

/**
 * ASSET ZONE: คลังสมบัติ (Up)
 */
function AssetZone() {
  return (
    <group position={[0, 30, 0]}>
       <Text position={[0, 5, 0]} fontSize={1} color="#34d399" anchorX="center">ASSET VAULT</Text>
       {/* 3D Grid of Assets */}
       <group position={[-6, 2, 0]}>
          {ASSETS.map((a, i) => {
             const x = (i % 4) * 4;
             const y = -Math.floor(i / 4) * 4;
             return (
               <group key={a.id} position={[x, y, 0]}>
                  <Float speed={2} rotationIntensity={0.5}>
                     <mesh>
                        <dodecahedronGeometry args={[1, 0]} />
                        <meshStandardMaterial color={a.color} wireframe />
                     </mesh>
                     <mesh scale={0.5}>
                        <dodecahedronGeometry args={[1, 0]} />
                        <meshBasicMaterial color={a.color} transparent opacity={0.5} />
                     </mesh>
                  </Float>
                  <Text position={[0, -1.5, 0]} fontSize={0.2} color="white" anchorX="center">Asset {i+1}</Text>
               </group>
             );
          })}
       </group>
    </group>
  );
}

/**
 * DASHBOARD ZONE: หอคอยบัญชาการ (Down)
 */
function DashboardZone() {
  return (
    <group position={[0, -30, 0]}>
       <Text position={[0, 5, 0]} fontSize={1} color="#facc15" anchorX="center">PERFORMANCE DECK</Text>
       {/* 3D Bar Charts */}
       <group position={[-5, -2, 0]}>
          {[3, 5, 2, 6, 4, 7, 5].map((h, i) => (
             <mesh key={i} position={[i * 1.5, h/2, 0]}>
                <boxGeometry args={[1, h, 1]} />
                <meshStandardMaterial color="#facc15" opacity={0.8} transparent />
                <mesh position={[0, 0.51, 0]} rotation={[-Math.PI/2, 0, 0]}>
                   <planeGeometry args={[0.9, 0.9]} />
                   <meshBasicMaterial color="white" />
                </mesh>
             </mesh>
          ))}
       </group>
       <Text position={[0, -4, 0]} fontSize={0.5} color="white" anchorX="center">WEEKLY PRODUCTIVITY</Text>
    </group>
  );
}

/**
 * Main Scene Manager
 */
function WorldManager({ view, setView }: { view: ViewMode, setView: (v: ViewMode) => void }) {
  const controlsRef = useRef<CameraControls>(null!);
  
  // Camera Fly-through Logic
  useEffect(() => {
    const coords: Record<ViewMode, [number, number, number]> = {
      HUB: [0, 0, 15],
      KANBAN: [40, 0, 15],
      BUILDER: [-40, 0, 12],
      ASSETS: [0, 30, 15],
      DASHBOARD: [0, -30, 15]
    };
    
    const [x, y, z] = coords[view];
    controlsRef.current?.setLookAt(x, y, z, x, y, 0, true); // Smooth transition
  }, [view]);

  return (
    <>
      <CameraControls ref={controlsRef} maxPolarAngle={Math.PI / 1.5} minPolarAngle={Math.PI / 3} minDistance={5} maxDistance={30} />
      
      {/* Lighting & Env */}
      <ambientLight intensity={0.5} />
      <pointLight position={[0, 0, 10]} intensity={1} />
      <Stars radius={150} depth={50} count={5000} factor={4} saturation={0} fade speed={0.5} />
      <Environment preset="city" />

      {/* Floating AI Orb (Persistent) */}
      <group position={[5, -3, 5]}> {/* Lock AI relative to scene or move with camera? For now, place in Hub */}
         {view === 'HUB' && <AIOrb active={true} />}
      </group>

      {/* ZONES */}
      <HubZone onNavigate={setView} />
      <KanbanZone />
      <BuilderZone />
      <AssetZone />
      <DashboardZone />
    </>
  );
}

// --- HUD Overlay (2D) ---

function HUD({ view, setView }: { view: ViewMode, setView: (v: ViewMode) => void }) {
  return (
    <div className="absolute inset-0 pointer-events-none p-6 flex flex-col justify-between">
      {/* Top Bar */}
      <div className="flex justify-between items-start pointer-events-auto">
         <div className="flex items-center gap-4">
            {view !== 'HUB' && (
              <button onClick={() => setView('HUB')} className="p-3 bg-white/10 backdrop-blur-md rounded-full text-white hover:bg-white/20 transition-all border border-white/10 group">
                 <ArrowLeft size={20} className="group-hover:-translate-x-1 transition-transform" />
              </button>
            )}
            <div>
               <h1 className="text-2xl font-black text-white tracking-widest flex items-center gap-2">
                  <Box className="text-indigo-500" /> CREATIVE STUDIO
               </h1>
               <div className="flex items-center gap-4 text-xs font-mono text-cyan-400">
                  <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse"/> {view} MODE</span>
                  <span className="text-slate-500">|</span>
                  <span>LAT: 13.7563° N</span>
               </div>
            </div>
         </div>
         
         <div className="flex gap-2">
            <button className="p-3 bg-black/40 backdrop-blur-md rounded-xl text-slate-300 hover:text-white border border-white/10" title="Collaborators">
               <Users size={18} />
            </button>
            <div className="h-10 w-px bg-white/10 mx-1"></div>
            <button className="p-3 bg-indigo-600 hover:bg-indigo-500 rounded-xl text-white shadow-lg shadow-indigo-500/50" title="AI Command">
               <Mic size={18} />
            </button>
         </div>
      </div>

      {/* Bottom Bar (Contextual) */}
      <div className="flex justify-center pointer-events-auto">
         <div className="flex gap-2 p-2 bg-black/60 backdrop-blur-xl rounded-2xl border border-white/10 shadow-2xl transform translate-y-2 hover:translate-y-0 transition-transform">
             <NavButton active={view === 'BUILDER'} onClick={() => setView('BUILDER')} icon={MonitorPlay} label="Builder" />
             <NavButton active={view === 'KANBAN'} onClick={() => setView('KANBAN')} icon={Layers} label="Kanban" />
             <NavButton active={view === 'HUB'} onClick={() => setView('HUB')} icon={Box} label="Hub" />
             <NavButton active={view === 'ASSETS'} onClick={() => setView('ASSETS')} icon={Database} label="Assets" />
             <NavButton active={view === 'DASHBOARD'} onClick={() => setView('DASHBOARD')} icon={BarChart3} label="Stats" />
         </div>
      </div>
    </div>
  );
}

function NavButton({ active, onClick, icon: Icon, label }: any) {
  return (
     <button 
       onClick={onClick}
       className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all ${
         active ? 'bg-indigo-600 text-white shadow-lg' : 'hover:bg-white/10 text-slate-400 hover:text-white'
       }`}
     >
        <Icon size={16} />
        <span className="text-xs font-bold">{label}</span>
     </button>
  );
}

// --- Main Page ---

export default function StudioPage() {
  const [view, setView] = useState<ViewMode>('HUB');

  return (
    <div className="h-screen w-full bg-slate-950 relative overflow-hidden">
      {/* 3D Layer */}
      <Canvas shadows camera={{ position: [0, 0, 15], fov: 40 }}>
         <Suspense fallback={null}>
            <WorldManager view={view} setView={setView} />
         </Suspense>
      </Canvas>

      {/* UI Layer */}
      <HUD view={view} setView={setView} />
      
      {/* CSS Overlay for CRT/Scanline Effect (Optional Polish) */}
      <div className="absolute inset-0 pointer-events-none bg-[linear-gradient(rgba(18,16,20,0)_50%,rgba(0,0,0,0.1)_50%),linear-gradient(90deg,rgba(255,0,0,0.03),rgba(0,255,0,0.01),rgba(0,0,255,0.03))] z-50 bg-[length:100%_2px,3px_100%] pointer-events-none" />
    </div>
  );
}