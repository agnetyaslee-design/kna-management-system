"use client";

import { signInWithPopup } from "firebase/auth";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { auth, googleProvider } from "@/lib/firebase";
import { useAuth } from "@/lib/useAuth";
import { upsertKnaUser } from "@/lib/stockService";
import { Fraunces, Noto_Sans_Thai } from "next/font/google";
import { ShieldCheck, Layers, Sparkles, BadgeCheck } from "lucide-react";

const displayFont = Fraunces({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  display: "swap",
});

const bodyFont = Noto_Sans_Thai({
  subsets: ["thai"],
  weight: ["300", "400", "500", "600", "700"],
  display: "swap",
});

export default function LoginPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && user) router.replace("/dashboard");
  }, [loading, user, router]);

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

  const highlights = [
    { title: "Realtime Stock", value: "99.9%", subtitle: "sync accuracy" },
    { title: "Audit Ready", value: "24/7", subtitle: "activity trace" },
    { title: "Role Secure", value: "RBAC", subtitle: "policy based" },
  ];

  const features = [
    {
      title: "สิทธิ์ตามบทบาท",
      desc: "ควบคุมการเข้าถึงด้วยบทบาทและทีมงาน",
      Icon: ShieldCheck,
    },
    {
      title: "เชื่อมข้อมูลเรียลไทม์",
      desc: "ติดตามยอดขายและสต๊อกแบบสด",
      Icon: Layers,
    },
    {
      title: "พร้อมใช้งานทันที",
      desc: "เข้าใช้งานด้วย Google Workspace",
      Icon: BadgeCheck,
    },
  ];

  return (
    <main
      className={`${bodyFont.className} min-h-screen relative overflow-hidden`}
      style={{
        background:
          "radial-gradient(circle at 20% 20%, rgba(16,185,129,0.18), transparent 45%), radial-gradient(circle at 80% 10%, rgba(249,115,22,0.15), transparent 40%), radial-gradient(circle at 50% 80%, rgba(14,116,144,0.14), transparent 45%), linear-gradient(180deg, #f8f5f0 0%, #eef2f7 100%)",
      }}
    >
      <div
        className="absolute inset-0 opacity-60 pointer-events-none"
        style={{
          backgroundImage:
            "linear-gradient(120deg, rgba(15,118,110,0.08) 1px, transparent 1px), linear-gradient(300deg, rgba(249,115,22,0.08) 1px, transparent 1px)",
          backgroundSize: "80px 80px",
        }}
      />
      <div
        className="absolute -top-20 -right-24 h-80 w-80 rounded-full bg-emerald-200/40 blur-3xl animate-float-slow"
        aria-hidden="true"
      />
      <div
        className="absolute -bottom-32 -left-10 h-96 w-96 rounded-full bg-orange-200/40 blur-3xl animate-float-slow"
        aria-hidden="true"
      />

      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-6xl items-center px-6 py-12">
        <div className="grid w-full grid-cols-1 gap-10 lg:grid-cols-[1.1fr_0.9fr]">
          <section className="flex flex-col justify-center gap-8 animate-rise">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200/80 bg-white/70 px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-emerald-800 shadow-sm">
              <Sparkles className="h-4 w-4" />
              K.N.A Inter Pharma
            </div>

            <div className="space-y-4">
              <h1
                className={`${displayFont.className} text-4xl sm:text-5xl lg:text-6xl font-bold text-slate-900 leading-tight`}
              >
                Dashboard for
                <span className="block text-emerald-700">Sales & Stock Intelligence</span>
              </h1>
              <p className="text-base sm:text-lg text-slate-600 max-w-xl">
                รวมข้อมูลการขาย สต๊อก และรายงานไว้ในจุดเดียว เพื่อการตัดสินใจที่รวดเร็วและปลอดภัย
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {highlights.map((item) => (
                <div
                  key={item.title}
                  className="rounded-2xl border border-white/80 bg-white/80 p-4 shadow-sm backdrop-blur"
                >
                  <div className="text-xs uppercase tracking-[0.2em] text-slate-400">{item.title}</div>
                  <div className="mt-2 text-2xl font-semibold text-slate-900">{item.value}</div>
                  <div className="text-xs text-slate-500">{item.subtitle}</div>
                </div>
              ))}
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              {features.map((feature, index) => (
                <div
                  key={feature.title}
                  className="rounded-2xl border border-slate-200/70 bg-white/70 p-4 shadow-sm backdrop-blur animate-enter"
                  style={{ animationDelay: `${0.15 + index * 0.12}s` }}
                >
                  <feature.Icon className="h-5 w-5 text-emerald-600" />
                  <div className="mt-3 text-sm font-semibold text-slate-800">{feature.title}</div>
                  <div className="mt-1 text-xs text-slate-500">{feature.desc}</div>
                </div>
              ))}
            </div>
          </section>

          <section className="relative flex items-center justify-center">
            <div className="w-full max-w-md">
              <div className="rounded-3xl border border-white/70 bg-white/85 p-8 shadow-2xl shadow-emerald-100/60 backdrop-blur-xl animate-enter">
                <div className="flex items-center justify-center">
                  <div className="h-20 w-44 rounded-2xl bg-white/95 p-2 shadow-md">
                    <img
                      src="/logo/logo-kna.png"
                      alt="K.N.A. Inter Pharma"
                      className="h-full w-full object-contain"
                    />
                  </div>
                </div>

                <div className="mt-6 text-center">
                  <h2 className={`${displayFont.className} text-2xl font-semibold text-slate-900`}>
                    Secure Sign In
                  </h2>
                  <p className="mt-2 text-sm text-slate-500">
                    ใช้บัญชี Google Workspace ของบริษัทเพื่อเข้าใช้งาน
                  </p>
                </div>

                {error && (
                  <div className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                    {error}
                  </div>
                )}

                <button
                  onClick={onLogin}
                  disabled={working}
                  className="mt-6 w-full rounded-2xl bg-emerald-600 px-6 py-4 text-sm font-semibold text-white shadow-lg shadow-emerald-200 transition-all hover:bg-emerald-700 disabled:opacity-60"
                >
                  {working ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบด้วย Google"}
                </button>

                <div className="mt-6 flex items-center gap-3 text-xs text-slate-400">
                  <div className="h-px flex-1 bg-slate-200" />
                  <span>Trusted Access</span>
                  <div className="h-px flex-1 bg-slate-200" />
                </div>

                <div className="mt-4 grid gap-3">
                  <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white/70 px-4 py-3 text-sm">
                    <span className="text-slate-600">System Status</span>
                    <span className="text-emerald-600 font-semibold">Operational</span>
                  </div>
                  <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white/70 px-4 py-3 text-sm">
                    <span className="text-slate-600">Last sync</span>
                    <span className="text-slate-800 font-semibold">Real-time</span>
                  </div>
                </div>

                <p className="mt-6 text-center text-xs text-slate-400">
                  เข้าสู่ระบบแล้วจะถูกตรวจสอบสิทธิ์อัตโนมัติ
                </p>
              </div>
            </div>
          </section>
        </div>
      </div>

      <style jsx global>{`
        @keyframes floatSlow {
          0%, 100% {
            transform: translateY(0px);
          }
          50% {
            transform: translateY(-18px);
          }
        }
        @keyframes rise {
          from {
            opacity: 0;
            transform: translateY(16px);
          }
          to {
            opacity: 1;
            transform: translateY(0px);
          }
        }
        @keyframes enter {
          from {
            opacity: 0;
            transform: translateY(12px);
          }
          to {
            opacity: 1;
            transform: translateY(0px);
          }
        }
        .animate-float-slow {
          animation: floatSlow 10s ease-in-out infinite;
        }
        .animate-rise {
          animation: rise 0.6s ease-out both;
        }
        .animate-enter {
          animation: enter 0.6s ease-out both;
        }
      `}</style>
    </main>
  );
}

