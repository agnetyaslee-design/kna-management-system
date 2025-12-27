"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useAuth } from "@/lib/useAuth";

const NAV_ITEMS = [
  { href: "/dashboard", label: "📊 ภาพรวม", icon: "📊" },
  { href: "/marketing", label: "🎯 การตลาด", icon: "🎯" }, // เพิ่มใหม่
  { href: "/sales", label: "💰 การขาย", icon: "💰" },
  { href: "/stock", label: "📦 สต็อก", icon: "📦" },
  { href: "/orders", label: "📝 ออเดอร์", icon: "📝" },
  { href: "/clinics", label: "🏥 คลินิก", icon: "🏥" },
  { href: "/team", label: "👥 ทีมงาน", icon: "👥" },
  { href: "/reports", label: "📈 รายงาน", icon: "📈" },
];

export function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b bg-white/80 backdrop-blur-lg">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-lg font-bold text-white shadow-lg shadow-blue-200">
              K
            </div>
            <div>
              <div className="text-xs font-medium text-blue-600">K.N.A. Inter Pharma</div>
              <div className="text-sm font-semibold text-slate-800">Management System</div>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={[
                    "px-3 py-2 rounded-lg text-sm font-medium transition-all",
                    isActive
                      ? "bg-blue-600 text-white shadow-lg shadow-blue-200"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
                  ].join(" ")}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-3">
            {user && (
              <>
                <div className="hidden sm:block text-right">
                  <div className="text-sm font-medium text-slate-800">{user.displayName || "ผู้ใช้งาน"}</div>
                  <div className="text-xs text-slate-500">{user.email}</div>
                </div>
                <button
                  onClick={() => signOut(auth)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-600 shadow-sm transition-all hover:bg-slate-50 hover:shadow"
                >
                  ออก
                </button>
              </>
            )}
          </div>
        </div>

        {/* Mobile Nav */}
        <nav className="md:hidden flex items-center gap-1 px-4 pb-3 overflow-x-auto">
          {NAV_ITEMS.map((item) => {
            const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                className={[
                  "shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-all",
                  isActive
                    ? "bg-blue-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200",
                ].join(" ")}
              >
                {item.icon}
              </Link>
            );
          })}
        </nav>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-6">
        {children}
      </main>
    </div>
  );
}



