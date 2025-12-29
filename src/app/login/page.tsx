"use client";

import { signInWithPopup } from "firebase/auth";
import { useRouter } from "next/navigation";
import { useEffect, useState, useRef, useCallback } from "react";
import { auth, googleProvider } from "@/lib/firebase";
import { useAuth } from "@/lib/useAuth";
import { upsertKnaUser } from "@/lib/stockService";

// Floating 3D Particle
function FloatingParticle({ delay, size, x, y }: { delay: number; size: number; x: number; y: number }) {
  return (
    <div
      className="absolute rounded-full bg-gradient-to-br from-blue-400/30 to-purple-400/30 backdrop-blur-sm animate-float"
      style={{
        width: size,
        height: size,
        left: `${x}%`,
        top: `${y}%`,
        animationDelay: `${delay}s`,
        animationDuration: `${6 + Math.random() * 4}s`,
      }}
    />
  );
}

export default function LoginPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });
  const [isHovering, setIsHovering] = useState(false);

  // Particles data
  const particles = useRef(
    Array.from({ length: 20 }, (_, i) => ({
      id: i,
      delay: Math.random() * 5,
      size: 20 + Math.random() * 60,
      x: Math.random() * 100,
      y: Math.random() * 100,
    }))
  ).current;

  useEffect(() => {
    if (!loading && user) router.replace("/dashboard");
  }, [loading, user, router]);

  // Mouse tracking for 3D effect
  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!cardRef.current || !containerRef.current) return;

    const container = containerRef.current.getBoundingClientRect();
    const card = cardRef.current.getBoundingClientRect();

    // Calculate position relative to container center
    const centerX = container.left + container.width / 2;
    const centerY = container.top + container.height / 2;

    const x = (e.clientX - centerX) / (container.width / 2);
    const y = (e.clientY - centerY) / (container.height / 2);

    setMousePosition({ x, y });
  }, []);

  const handleMouseEnter = () => setIsHovering(true);
  const handleMouseLeave = () => {
    setIsHovering(false);
    setMousePosition({ x: 0, y: 0 });
  };

  const onLogin = async () => {
    setError(null);
    setWorking(true);
    try {
      const res = await signInWithPopup(auth, googleProvider);
      await upsertKnaUser(res.user);
      router.replace("/dashboard");
    } catch (e: any) {
      setError(e?.message || "เข้าสู่ระบบไม่สำเร็จ");
    } finally {
      setWorking(false);
    }
  };

  // Card transform style based on mouse position
  const cardStyle = {
    transform: isHovering
      ? `perspective(1000px) rotateY(${mousePosition.x * 10}deg) rotateX(${-mousePosition.y * 10}deg) translateZ(20px)`
      : "perspective(1000px) rotateY(0deg) rotateX(0deg) translateZ(0px)",
    transition: isHovering ? "transform 0.1s ease-out" : "transform 0.5s ease-out",
  };

  // Glow effect style
  const glowStyle = {
    background: isHovering
      ? `radial-gradient(circle at ${50 + mousePosition.x * 30}% ${50 + mousePosition.y * 30}%, rgba(99, 102, 241, 0.3), transparent 50%)`
      : "none",
  };

  return (
    <main
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className="min-h-screen flex items-center justify-center p-6 overflow-hidden relative"
      style={{
        background: "linear-gradient(135deg, #0f172a 0%, #1e1b4b 50%, #0f172a 100%)",
      }}
    >
      {/* Animated Background Grid */}
      <div
        className="absolute inset-0 opacity-20"
        style={{
          backgroundImage: `
            linear-gradient(rgba(99, 102, 241, 0.3) 1px, transparent 1px),
            linear-gradient(90deg, rgba(99, 102, 241, 0.3) 1px, transparent 1px)
          `,
          backgroundSize: "50px 50px",
          transform: `translate(${mousePosition.x * 10}px, ${mousePosition.y * 10}px)`,
          transition: "transform 0.3s ease-out",
        }}
      />

      {/* Floating Particles */}
      {particles.map((p) => (
        <FloatingParticle key={p.id} {...p} />
      ))}

      {/* Glowing Orbs */}
      <div
        className="absolute w-96 h-96 rounded-full blur-3xl opacity-30 bg-blue-500"
        style={{
          top: "20%",
          left: "10%",
          transform: `translate(${mousePosition.x * -30}px, ${mousePosition.y * -30}px)`,
          transition: "transform 0.5s ease-out",
        }}
      />
      <div
        className="absolute w-80 h-80 rounded-full blur-3xl opacity-20 bg-purple-500"
        style={{
          bottom: "10%",
          right: "15%",
          transform: `translate(${mousePosition.x * 40}px, ${mousePosition.y * 40}px)`,
          transition: "transform 0.5s ease-out",
        }}
      />
      <div
        className="absolute w-64 h-64 rounded-full blur-3xl opacity-20 bg-indigo-500"
        style={{
          top: "60%",
          left: "60%",
          transform: `translate(${mousePosition.x * 20}px, ${mousePosition.y * 20}px)`,
          transition: "transform 0.5s ease-out",
        }}
      />

      {/* 3D Login Card */}
      <div
        ref={cardRef}
        style={cardStyle}
        className="relative w-full max-w-md z-10"
      >
        {/* Card Glow Effect */}
        <div
          className="absolute -inset-1 rounded-3xl blur-xl opacity-75"
          style={glowStyle}
        />

        {/* Glass Card */}
        <div className="relative rounded-3xl border border-white/10 bg-white/10 backdrop-blur-xl p-8 shadow-2xl overflow-hidden">
          {/* Inner Glow */}
          <div
            className="absolute inset-0 rounded-3xl opacity-50"
            style={glowStyle}
          />

          {/* Logo */}
          <div className="relative flex justify-center mb-6">
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center shadow-lg shadow-purple-500/30 transform hover:scale-110 transition-transform">
              <span className="text-3xl font-bold text-white">K</span>
            </div>
          </div>

          {/* Title */}
          <div className="relative text-center mb-8">
            <h1 className="text-2xl font-bold text-white mb-2">
              K.N.A. Inter Pharma
            </h1>
            <p className="text-white/60 text-sm">
              Management System
            </p>
          </div>

          {/* Error Message */}
          {error && (
            <div className="relative mb-6 rounded-xl border border-red-500/30 bg-red-500/10 backdrop-blur-sm p-4 text-sm text-red-300">
              {error}
            </div>
          )}

          {/* Login Button */}
          <button
            onClick={onLogin}
            disabled={working}
            className="relative w-full group"
          >
            <div className="absolute -inset-1 bg-gradient-to-r from-blue-600 to-purple-600 rounded-xl blur opacity-70 group-hover:opacity-100 transition-opacity" />
            <div className="relative flex items-center justify-center gap-3 px-6 py-4 bg-gradient-to-r from-blue-600 to-purple-600 rounded-xl text-white font-semibold shadow-lg transform group-hover:scale-[1.02] group-active:scale-[0.98] transition-all disabled:opacity-60">
              {working ? (
                <>
                  <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  <span>กำลังเข้าสู่ระบบ...</span>
                </>
              ) : (
                <>
                  <svg className="w-5 h-5" viewBox="0 0 24 24">
                    <path
                      fill="currentColor"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="currentColor"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="currentColor"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="currentColor"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                  <span>เข้าสู่ระบบด้วย Google</span>
                </>
              )}
            </div>
          </button>

          {/* Divider */}
          <div className="relative flex items-center gap-4 my-6">
            <div className="flex-1 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />
            <span className="text-white/40 text-xs">หรือ</span>
            <div className="flex-1 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />
          </div>

          {/* Features */}
          <div className="relative grid grid-cols-3 gap-3">
            {[
              { icon: "📦", label: "Stock" },
              { icon: "💰", label: "Sales" },
              { icon: "📊", label: "Reports" },
            ].map((feature) => (
              <div
                key={feature.label}
                className="flex flex-col items-center gap-1 p-3 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 hover:border-white/20 transition-all cursor-default"
              >
                <span className="text-xl">{feature.icon}</span>
                <span className="text-xs text-white/60">{feature.label}</span>
              </div>
            ))}
          </div>

          {/* Footer */}
          <p className="relative mt-6 text-center text-xs text-white/40">
            เข้าสู่ระบบด้วยบัญชี Google ของบริษัท
          </p>
        </div>
      </div>

      {/* CSS Animations */}
      <style jsx global>{`
        @keyframes float {
          0%, 100% {
            transform: translateY(0px) rotate(0deg);
            opacity: 0.3;
          }
          50% {
            transform: translateY(-30px) rotate(180deg);
            opacity: 0.6;
          }
        }
        .animate-float {
          animation: float 8s ease-in-out infinite;
        }
      `}</style>
    </main>
  );
}
