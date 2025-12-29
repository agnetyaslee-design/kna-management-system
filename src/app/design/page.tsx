"use client";

import React, { useEffect, useState, useRef, Suspense } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import {
  Float, Environment, MeshDistortMaterial, Text,
  CameraControls, Stars, Sparkles
} from '@react-three/drei';
import * as THREE from 'three';
import { db } from "@/lib/firebase";
import { collection, onSnapshot, query, orderBy, where } from 'firebase/firestore';
import { COL } from "@/lib/collections";
import { useAuth } from "@/lib/useAuth";
import { usePermissions } from "@/lib/usePermissions";
import { AccessDenied } from "@/components/AccessDenied";
import {
  type StudioProject, type StudioTask, type StudioReview,
  getStatusColor, createProject
} from "@/lib/studioService";
import Link from "next/link";
import {
  Box, Users, Layers, Zap, Database, BarChart3,
  MonitorPlay, ArrowLeft, Plus, CheckCircle, Clock, AlertTriangle,
  Folder, Eye, Settings, Sparkles as SparklesIcon
} from 'lucide-react';

type ViewMode = 'HUB' | 'PROJECTS' | 'TASKS' | 'REVIEW' | 'ASSETS' | 'SETTINGS';

// --- 3D Components ---

function AIOrb({ onClick }: { onClick: () => void }) {
  const [hovered, setHover] = useState(false);
  const meshRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (meshRef.current) {
      meshRef.current.rotation.y += 0.01;
    }
  });

  return (
    <group position={[0, -2, 0]}>
      <Float speed={5} rotationIntensity={1} floatIntensity={1}>
        <mesh
          ref={meshRef}
          onPointerOver={() => setHover(true)}
          onPointerOut={() => setHover(false)}
          onClick={onClick}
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
        <mesh rotation={[Math.PI / 2, 0, 0]} scale={1.5}>
          <ringGeometry args={[0.6, 0.62, 64]} />
          <meshBasicMaterial color="#06b6d4" transparent opacity={0.3} side={THREE.DoubleSide} />
        </mesh>
      </Float>
    </group>
  );
}

function ProjectCard3D({ project, index, onClick }: {
  project: StudioProject;
  index: number;
  onClick: () => void;
}) {
  const [hovered, setHover] = useState(false);
  const x = (index % 3 - 1) * 4.5;
  const y = -Math.floor(index / 3) * 5;

  return (
    <group position={[x, y, 0]} onClick={onClick}>
      <Float speed={2} rotationIntensity={0.1} floatIntensity={0.5}>
        <mesh
          onPointerOver={() => { setHover(true); document.body.style.cursor = 'pointer'; }}
          onPointerOut={() => { setHover(false); document.body.style.cursor = 'auto'; }}
          scale={hovered ? 1.05 : 1}
        >
          <boxGeometry args={[3.5, 4.5, 0.2]} />
          <meshPhysicalMaterial
            color={project.color}
            roughness={0.1}
            metalness={0.8}
            transparent
            opacity={hovered ? 1 : 0.9}
          />
        </mesh>
        {/* Title */}
        <Text position={[0, 1, 0.15]} fontSize={0.28} color="white" anchorX="center" maxWidth={3}>
          {project.title}
        </Text>
        {/* Status */}
        <mesh position={[0, -0.2, 0.15]}>
          <planeGeometry args={[1.5, 0.4]} />
          <meshBasicMaterial color={getStatusColor(project.status)} transparent opacity={0.8} />
        </mesh>
        <Text position={[0, -0.2, 0.2]} fontSize={0.15} color="white" anchorX="center">
          {project.status.toUpperCase()}
        </Text>
        {/* Task Count */}
        <Text position={[0, -1, 0.15]} fontSize={0.18} color="#94a3b8" anchorX="center">
          {project.taskCount || 0} Tasks • {project.completedTaskCount || 0} Done
        </Text>
        {/* Priority Indicator */}
        {project.priority === 'urgent' && (
          <mesh position={[1.3, 1.8, 0.15]}>
            <circleGeometry args={[0.2, 32]} />
            <meshBasicMaterial color="#ef4444" />
          </mesh>
        )}
      </Float>
    </group>
  );
}

function HubZone({
  projects,
  stats,
  onProjectClick,
  onNavigate
}: {
  projects: StudioProject[];
  stats: { total: number; urgent: number; review: number; completed: number };
  onProjectClick: (project: StudioProject) => void;
  onNavigate: (v: ViewMode) => void;
}) {
  return (
    <group position={[0, 2, 0]}>
      {/* Title */}
      <Text position={[0, 6, 0]} fontSize={1} color="white" anchorX="center" fontWeight="bold">
        CREATIVE STUDIO
      </Text>
      <Text position={[0, 5, 0]} fontSize={0.3} color="#94a3b8" anchorX="center">
        ศูนย์ควบคุมการผลิตงานสร้างสรรค์
      </Text>

      {/* Stats Bar */}
      <group position={[-6, 3, 0]}>
        {[
          { label: 'ทั้งหมด', value: stats.total, color: '#6366f1' },
          { label: 'เร่งด่วน', value: stats.urgent, color: '#ef4444' },
          { label: 'รอตรวจ', value: stats.review, color: '#f59e0b' },
          { label: 'เสร็จแล้ว', value: stats.completed, color: '#10b981' },
        ].map((stat, i) => (
          <group key={stat.label} position={[i * 4, 0, 0]}>
            <mesh>
              <boxGeometry args={[3, 1.5, 0.1]} />
              <meshBasicMaterial color="#1e293b" transparent opacity={0.8} />
            </mesh>
            <Text position={[0, 0.3, 0.1]} fontSize={0.5} color={stat.color} anchorX="center" fontWeight="bold">
              {stat.value}
            </Text>
            <Text position={[0, -0.3, 0.1]} fontSize={0.15} color="#94a3b8" anchorX="center">
              {stat.label}
            </Text>
          </group>
        ))}
      </group>

      {/* Project Cards */}
      <group position={[0, -2, 0]}>
        {projects.slice(0, 6).map((project, i) => (
          <ProjectCard3D
            key={project.id}
            project={project}
            index={i}
            onClick={() => onProjectClick(project)}
          />
        ))}
        {projects.length === 0 && (
          <Text position={[0, 0, 0]} fontSize={0.4} color="#64748b" anchorX="center">
            ยังไม่มีโปรเจกต์ กดปุ่ม + เพื่อสร้างใหม่
          </Text>
        )}
      </group>

      {/* Quick Navigation */}
      <group position={[0, -10, 0]}>
        <Text position={[0, 1, 0]} fontSize={0.25} color="#64748b" anchorX="center">
          QUICK NAVIGATION
        </Text>
        {[
          { label: 'Projects', view: 'PROJECTS' as ViewMode, x: -6 },
          { label: 'Tasks', view: 'TASKS' as ViewMode, x: -2 },
          { label: 'Review', view: 'REVIEW' as ViewMode, x: 2 },
          { label: 'Assets', view: 'ASSETS' as ViewMode, x: 6 },
        ].map((nav) => (
          <group
            key={nav.label}
            position={[nav.x, 0, 0]}
            onClick={() => onNavigate(nav.view)}
          >
            <mesh
              onPointerOver={() => document.body.style.cursor = 'pointer'}
              onPointerOut={() => document.body.style.cursor = 'auto'}
            >
              <boxGeometry args={[3, 1.2, 0.1]} />
              <meshBasicMaterial color="#334155" />
            </mesh>
            <Text position={[0, 0, 0.1]} fontSize={0.2} color="white" anchorX="center">
              {nav.label}
            </Text>
          </group>
        ))}
      </group>
    </group>
  );
}

function WorldManager({
  view,
  projects,
  stats,
  onProjectClick,
  onNavigate
}: {
  view: ViewMode;
  projects: StudioProject[];
  stats: { total: number; urgent: number; review: number; completed: number };
  onProjectClick: (project: StudioProject) => void;
  onNavigate: (v: ViewMode) => void;
}) {
  const controlsRef = useRef<CameraControls>(null!);

  useEffect(() => {
    const coords: Record<ViewMode, [number, number, number]> = {
      HUB: [0, 0, 20],
      PROJECTS: [0, 0, 20],
      TASKS: [0, 0, 20],
      REVIEW: [0, 0, 20],
      ASSETS: [0, 0, 20],
      SETTINGS: [0, 0, 20],
    };

    const [x, y, z] = coords[view];
    controlsRef.current?.setLookAt(x, y, z, x, y, 0, true);
  }, [view]);

  return (
    <>
      <CameraControls
        ref={controlsRef}
        maxPolarAngle={Math.PI / 1.5}
        minPolarAngle={Math.PI / 3}
        minDistance={10}
        maxDistance={40}
      />

      <ambientLight intensity={0.5} />
      <pointLight position={[0, 10, 10]} intensity={1} />
      <Stars radius={200} depth={50} count={3000} factor={4} saturation={0} fade speed={0.3} />
      <Sparkles count={50} scale={30} size={3} speed={0.3} color="#6366f1" />
      <Environment preset="city" />

      <HubZone
        projects={projects}
        stats={stats}
        onProjectClick={onProjectClick}
        onNavigate={onNavigate}
      />

      {/* AI Orb */}
      <group position={[10, -5, 5]}>
        <AIOrb onClick={() => alert("🤖 AI Assistant: สวัสดีครับ! ผมพร้อมช่วยเหลือคุณ")} />
      </group>
    </>
  );
}

// --- 2D HUD ---

function HUD({
  view,
  stats,
  onNewProject,
  loading
}: {
  view: ViewMode;
  stats: { total: number; urgent: number; review: number; completed: number };
  onNewProject: () => void;
  loading: boolean;
}) {
  return (
    <div className="absolute inset-0 pointer-events-none p-4 md:p-6 flex flex-col justify-between">
      {/* Top Bar */}
      <div className="flex justify-between items-start pointer-events-auto">
        <div className="flex items-center gap-4">
          <Link href="/marketing">
            <button className="p-3 bg-white/10 backdrop-blur-md rounded-full text-white hover:bg-white/20 transition-all border border-white/10">
              <ArrowLeft size={20} />
            </button>
          </Link>
          <div>
            <h1 className="text-xl md:text-2xl font-black text-white tracking-wide flex items-center gap-2">
              <Box className="text-indigo-400" /> CREATIVE STUDIO
            </h1>
            <div className="flex items-center gap-3 text-xs font-mono text-cyan-400">
              <span className="flex items-center gap-1">
                <div className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
                {view} MODE
              </span>
              <span className="text-slate-500">|</span>
              <span className="text-slate-400">K.N.A. Inter Pharma</span>
            </div>
          </div>
        </div>

        <div className="flex gap-2">
          <button
            onClick={onNewProject}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 rounded-xl text-white shadow-lg shadow-indigo-500/50 transition-all"
          >
            <Plus size={18} />
            <span className="hidden md:inline text-sm font-medium">New Project</span>
          </button>
        </div>
      </div>

      {/* Quick Stats - Bottom Left */}
      <div className="flex gap-2 pointer-events-auto">
        <div className="flex gap-2 p-2 bg-black/60 backdrop-blur-xl rounded-xl border border-white/10">
          <StatBadge icon={Folder} value={stats.total} label="Projects" color="indigo" />
          <StatBadge icon={AlertTriangle} value={stats.urgent} label="Urgent" color="red" />
          <StatBadge icon={Eye} value={stats.review} label="Review" color="amber" />
          <StatBadge icon={CheckCircle} value={stats.completed} label="Done" color="emerald" />
        </div>
      </div>

      {/* Navigation - Bottom Center */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 pointer-events-auto">
        <div className="flex gap-1 p-2 bg-black/70 backdrop-blur-xl rounded-2xl border border-white/10 shadow-2xl">
          <NavLink href="/design" icon={Box} label="Hub" active />
          <NavLink href="/design/projects" icon={Folder} label="Projects" />
          <NavLink href="/design/review" icon={Eye} label="Review" />
          <NavLink href="/design/assets" icon={Database} label="Assets" />
          <NavLink href="/design/performance" icon={BarChart3} label="Stats" />
          <NavLink href="/design/ai" icon={SparklesIcon} label="AI" />
        </div>
      </div>

      {/* Loading Overlay */}
      {loading && (
        <div className="absolute inset-0 bg-slate-950/80 flex items-center justify-center">
          <div className="text-white text-center">
            <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p>Loading Creative Studio...</p>
          </div>
        </div>
      )}
    </div>
  );
}

function StatBadge({ icon: Icon, value, label, color }: any) {
  const colors: Record<string, string> = {
    indigo: 'text-indigo-400',
    red: 'text-red-400',
    amber: 'text-amber-400',
    emerald: 'text-emerald-400',
  };
  return (
    <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/5">
      <Icon size={14} className={colors[color]} />
      <span className="text-white font-bold text-sm">{value}</span>
      <span className="text-slate-400 text-xs hidden md:inline">{label}</span>
    </div>
  );
}

function NavLink({ href, icon: Icon, label, active }: any) {
  return (
    <Link href={href}>
      <button className={`flex items-center gap-2 px-3 md:px-4 py-2 rounded-xl transition-all ${active
          ? 'bg-indigo-600 text-white shadow-lg'
          : 'hover:bg-white/10 text-slate-400 hover:text-white'
        }`}>
        <Icon size={16} />
        <span className="text-xs font-medium hidden md:inline">{label}</span>
      </button>
    </Link>
  );
}

// --- Create Project Modal ---

function CreateProjectModal({
  open,
  onClose,
  onCreate
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (title: string, color: string) => void;
}) {
  const [title, setTitle] = useState("");
  const [color, setColor] = useState("#6366f1");
  const colors = ["#6366f1", "#ec4899", "#f59e0b", "#10b981", "#3b82f6", "#8b5cf6"];

  if (!open) return null;

  return (
    <div className="absolute inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-slate-900 rounded-2xl p-6 w-full max-w-md border border-white/10 shadow-2xl">
        <h2 className="text-xl font-bold text-white mb-4">🚀 สร้างโปรเจกต์ใหม่</h2>

        <div className="space-y-4">
          <div>
            <label className="block text-sm text-slate-400 mb-2">ชื่อโปรเจกต์</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="เช่น Neo Cat Launch Campaign"
              className="w-full px-4 py-3 bg-slate-800 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm text-slate-400 mb-2">สีโปรเจกต์</label>
            <div className="flex gap-2">
              {colors.map((c) => (
                <button
                  key={c}
                  onClick={() => setColor(c)}
                  className={`w-10 h-10 rounded-full transition-all ${color === c ? 'ring-2 ring-white ring-offset-2 ring-offset-slate-900 scale-110' : ''}`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="flex gap-3 mt-6">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-3 bg-slate-800 text-slate-300 rounded-xl hover:bg-slate-700 transition-all"
          >
            ยกเลิก
          </button>
          <button
            onClick={() => { onCreate(title, color); setTitle(""); }}
            disabled={!title.trim()}
            className="flex-1 px-4 py-3 bg-indigo-600 text-white rounded-xl hover:bg-indigo-500 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            สร้างโปรเจกต์
          </button>
        </div>
      </div>
    </div>
  );
}

// --- Main Page ---

export default function CreativeStudioPage() {
  const { user, loading: authLoading } = useAuth();
  const { hasPermission, loading: permLoading } = usePermissions();
  const [view, setView] = useState<ViewMode>('HUB');
  const [projects, setProjects] = useState<StudioProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Fetch projects from Firestore
  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, COL.studioProjects),
      orderBy("createdAt", "desc")
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      } as StudioProject));
      setProjects(data);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user]);

  // Calculate stats
  const stats = {
    total: projects.length,
    urgent: projects.filter(p => p.priority === 'urgent').length,
    review: projects.filter(p => p.status === 'review').length,
    completed: projects.filter(p => p.status === 'completed').length,
  };

  // Create new project
  const handleCreateProject = async (title: string, color: string) => {
    if (!user) return;
    try {
      await createProject({
        title,
        color,
        ownerId: user.uid,
        ownerName: user.displayName || user.email || "Unknown",
      });
      setShowCreateModal(false);
    } catch (error) {
      console.error("Error creating project:", error);
      alert("สร้างโปรเจกต์ไม่สำเร็จ");
    }
  };

  // Permission check
  if (!permLoading && !hasPermission("marketing.view")) {
    return <AccessDenied message="คุณไม่มีสิทธิ์เข้าถึง Creative Studio" />;
  }

  if (authLoading || permLoading) {
    return (
      <div className="h-screen w-full bg-slate-950 flex items-center justify-center">
        <div className="text-white text-center">
          <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p>Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-full bg-slate-950 relative overflow-hidden">
      {/* 3D Layer */}
      <Canvas shadows camera={{ position: [0, 0, 20], fov: 40 }}>
        <Suspense fallback={null}>
          <WorldManager
            view={view}
            projects={projects}
            stats={stats}
            onProjectClick={(project) => {
              window.location.href = `/design/projects?id=${project.id}`;
            }}
            onNavigate={setView}
          />
        </Suspense>
      </Canvas>

      {/* UI Layer */}
      <HUD
        view={view}
        stats={stats}
        onNewProject={() => setShowCreateModal(true)}
        loading={loading}
      />

      {/* Create Project Modal */}
      <CreateProjectModal
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onCreate={handleCreateProject}
      />

      {/* Scanline Effect */}
      <div className="absolute inset-0 pointer-events-none bg-[linear-gradient(rgba(18,16,20,0)_50%,rgba(0,0,0,0.05)_50%)] bg-[length:100%_2px] z-40" />
    </div>
  );
}