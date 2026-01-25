"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useRef, useEffect } from "react";
import { signOut } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { useAuth } from "@/lib/useAuth";
import { usePermissions } from "@/lib/usePermissions";
import { getTeamLabel } from "@/lib/teamService";
import type { Feature } from "@/lib/acl";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { COL } from "@/lib/collections";

const NAV_ITEMS: { href: string; label: string; icon: string; feature: Feature }[] = [
  { href: "/dashboard", label: "📊 ภาพรวม", icon: "📊", feature: "dashboard" },
  { href: "/marketing", label: "🎯 การตลาด", icon: "🎯", feature: "marketing" },
  { href: "/sales", label: "💰 การขาย", icon: "💰", feature: "sales" },
  { href: "/stock", label: "📦 สต็อก", icon: "📦", feature: "stock" },
  { href: "/orders", label: "📝 ออเดอร์", icon: "📝", feature: "orders" },
  { href: "/clinics", label: "🏥 คลินิก", icon: "🏥", feature: "clinics" },
  { href: "/team", label: "👥 ทีมงาน", icon: "👥", feature: "team" },
  { href: "/reports", label: "📈 รายงาน", icon: "📈", feature: "reports" },
];

// Role labels mapping
const getRoleLabel = (role?: string): string => {
  const roleLabels: Record<string, string> = {
    marketing: "Marketing",
    sales: "Sales",
    operations: "Operations",
    management: "Management",
    super_admin: "Super Admin",
  };
  return roleLabels[role?.toLowerCase() || ""] || role || "Staff";
};

// Role icon mapping
const getRoleIcon = (role?: string): string => {
  const roleIcons: Record<string, string> = {
    marketing: "🎯",
    sales: "💰",
    operations: "📦",
    management: "👑",
    super_admin: "🛡️",
  };
  return roleIcons[role?.toLowerCase() || ""] || "👤";
};

export function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { user: userProfile, team, role, can, loading: profileLoading } = usePermissions();
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const menuRef = useRef<HTMLDivElement>(null);

  const canManageUsers = can("team", "create") || can("team", "delete");

  // Close menu when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowUserMenu(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Track online presence in Firebase
  useEffect(() => {
    if (!user) return;

    const userStatusRef = doc(db, COL.users, user.uid);

    // Update online status when user is active
    const updateOnlineStatus = async (online: boolean) => {
      try {
        await setDoc(
          userStatusRef,
          {
            isOnline: online,
            lastSeen: serverTimestamp(),
          },
          { merge: true }
        );
        setIsOnline(online);
      } catch (error) {
        console.error("Error updating online status:", error);
      }
    };

    // Set online when component mounts
    updateOnlineStatus(true);

    // Handle window events for presence
    const handleOnline = () => updateOnlineStatus(true);
    const handleOffline = () => updateOnlineStatus(false);
    const handleBeforeUnload = () => updateOnlineStatus(false);
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        updateOnlineStatus(false);
      } else {
        updateOnlineStatus(true);
      }
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("beforeunload", handleBeforeUnload);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    // Cleanup: set offline when component unmounts
    return () => {
      updateOnlineStatus(false);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("beforeunload", handleBeforeUnload);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [user]);


  // Pages that don't need layout
  const isDesignPage = pathname === '/design';
  const isPendingPage = pathname === '/pending-approval';
  const isLoginPage = pathname === '/login';

  // Redirect unapproved users to pending page (except super admins)
  // Use setTimeout to allow time for Firestore data to load
  useEffect(() => {
    // Don't redirect while loading
    if (authLoading || profileLoading) return;

    // Skip redirect for login and pending pages
    if (isLoginPage || isPendingPage || isDesignPage) return;

    // If user has role, don't redirect
    if (role) return;

    // Only redirect if user is logged in but has no team
    // Add a delay to ensure Firestore data has time to load
    if (user && !role) {
      const timeout = setTimeout(() => {
        console.log("[AppLayout] User has no team, redirecting to pending-approval");
        router.replace('/pending-approval');
      }, 500); // Wait 500ms before redirecting

      return () => clearTimeout(timeout);
    }
  }, [authLoading, profileLoading, user, role, router, isLoginPage, isPendingPage, isDesignPage]);

  // If on special pages, just render children
  if (isDesignPage || isPendingPage) {
    return <>{children}</>;
  }

  // Show loading while checking auth
  if (authLoading || profileLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-emerald-50">
        <div className="text-center">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-emerald-600 border-t-transparent mx-auto"></div>
          <p className="mt-4 text-slate-600">กำลังตรวจสอบ...</p>
        </div>
      </div>
    );
  }

  // If user has no team and is not super admin, show loading (waiting for redirect or data)
  if (user && !role) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-emerald-50">
        <div className="text-center">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-emerald-600 border-t-transparent mx-auto"></div>
          <p className="mt-4 text-slate-600">กำลังตรวจสอบสิทธิ์...</p>
        </div>
      </div>
    );
  }

  // Layout ปกติสำหรับหน้าอื่นๆ
  return (
    <div className="min-h-screen text-slate-900 relative">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: "url('/logo/logo-kna.png')",
          backgroundRepeat: "repeat",
          backgroundSize: "240px auto",
          opacity: 0.05,
          transform: "rotate(-6deg)",
          transformOrigin: "center",
          zIndex: 0,
        }}
      />
      {/* Modern Header */}
      <header className="sticky top-0 z-50">
        <div className="border-b border-slate-200/70 bg-white/80 backdrop-blur-xl shadow-sm">
          <div className="mx-auto max-w-7xl px-4">
            <div className="flex h-[60px] items-center justify-between gap-3">
            {/* Logo */}
            <Link href="/dashboard" className="flex items-center gap-3 group shrink-0">
              <div className="relative">
                <div className="flex h-8 w-[120px] sm:h-9 sm:w-[132px] lg:w-[140px] items-center justify-center rounded-xl border border-slate-200/70 bg-white/95 p-1 shadow-md shadow-slate-200/70 transition-all group-hover:shadow-lg group-hover:shadow-slate-200/80 group-hover:scale-[1.02]">
                  <img
                    src="/logo/logo-kna.png"
                    alt="K.N.A. Inter Pharma"
                    className="h-full w-full object-contain"
                  />
                </div>
              </div>
            </Link>

            {/* Navigation Pills */}
            <nav className="hidden lg:flex items-center gap-1.5">
              <div className="flex items-center gap-1 rounded-full border border-slate-200/80 bg-white/70 p-1 shadow-sm backdrop-blur">
                {NAV_ITEMS.filter((item) => can(item.feature, "read")).map((item) => {
                  const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={[
                        "relative px-2.5 py-1.5 rounded-full text-[12px] font-medium transition-all duration-200 flex items-center gap-1.5",
                        isActive
                          ? "bg-slate-900 text-white shadow-md shadow-slate-900/10"
                          : "text-slate-600 hover:text-slate-900 hover:bg-slate-100",
                      ].join(" ")}
                    >
                      <span className="text-sm opacity-80">{item.icon}</span>
                      <span>{item.label.replace(item.icon + " ", "")}</span>
                    </Link>
                  );
                })}
              </div>

              {/* Admin Button - Separate */}
              {canManageUsers && (
                <Link
                  href="/admin/users"
                  className={[
                    "ml-1 px-3 py-1.5 rounded-full text-[11px] font-semibold uppercase tracking-wide transition-all duration-200 flex items-center gap-1.5",
                    pathname.startsWith("/admin")
                      ? "bg-amber-500 text-white shadow-lg shadow-amber-500/30"
                      : "bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200/60",
                  ].join(" ")}
                >
                  <span>👑</span>
                  <span>Admin</span>
                </Link>
              )}

              {/* Product Showcase Button - Special Design */}
              <Link
                href="/Product"
                className={[
                  "ml-1 px-3 py-1.5 rounded-full text-[11px] font-semibold uppercase tracking-wide transition-all duration-200 flex items-center gap-1.5 group",
                  pathname.startsWith("/Product")
                    ? "bg-emerald-600 text-white shadow-lg shadow-emerald-500/30"
                    : "bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white border border-emerald-200/60 hover:border-transparent",
                ].join(" ")}
              >
                <span className="text-base group-hover:animate-pulse">✨</span>
                <span>Product</span>
              </Link>
            </nav>

            {/* Right Side Actions */}
            <div className="flex items-center gap-2">
              {user && (
                <>
                  {/* Settings Button */}
                  <Link
                    href="/settings"
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200/70 bg-white/80 text-slate-600 shadow-sm transition-all hover:bg-slate-100 hover:text-slate-900 hover:shadow-md"
                    title="ตั้งค่าระบบ"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                  </Link>

                  {/* User Profile Button */}
                  <div className="relative" ref={menuRef}>
                    <button
                      onClick={() => setShowUserMenu(!showUserMenu)}
                      className="flex items-center gap-2 rounded-full border border-slate-200/70 bg-white/80 pl-1 pr-2.5 py-1 shadow-sm backdrop-blur transition-all hover:shadow-md hover:border-teal-200 group"
                    >
                      {/* Avatar */}
                      <div className="relative">
                        {user.photoURL ? (
                          <img
                            src={user.photoURL}
                            alt=""
                            className="h-7 w-7 rounded-full object-cover ring-2 ring-white"
                          />
                        ) : (
                          <div className="h-7 w-7 rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white text-[11px] font-bold ring-2 ring-white">
                            {user.displayName?.charAt(0) || user.email?.charAt(0) || "U"}
                          </div>
                        )}
                        <div className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white ${isOnline ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                      </div>

                      {/* Name & Role */}
                      <div className="hidden md:block text-left">
                        <div className="text-[13px] font-semibold text-slate-800 leading-tight group-hover:text-slate-900 transition-colors">
                          {user.displayName || user.email?.split("@")[0]}
                        </div>
                        <div className="flex items-center gap-1">
                          <span className={[
                            "inline-flex items-center gap-0.5 text-[9px] font-medium px-1.5 py-0.5 rounded-full",
                            team === "management" ? "bg-amber-100 text-amber-700" :
                              team === "operations" ? "bg-teal-100 text-teal-700" :
                                team === "marketing" ? "bg-rose-100 text-rose-700" :
                                  team === "sales" ? "bg-emerald-100 text-emerald-700" :
                                    "bg-slate-100 text-slate-600"
                          ].join(" ")}>
                            {team ? getTeamLabel(team) : "Staff"}
                          </span>
                        </div>
                      </div>

                      {/* Dropdown Arrow */}
                      <svg className={`w-3 h-3 text-slate-400 transition-transform ${showUserMenu ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    </button>

                    {/* Dropdown Menu */}
                    {showUserMenu && (
                      <div className="absolute right-0 mt-2 w-72 rounded-xl border border-slate-200 bg-white shadow-xl animate-in fade-in slide-in-from-top-2 duration-200">
                        {/* User Status Header */}
                        <div className="border-b border-slate-100 p-4">
                          <div className="flex items-center gap-3">
                            <div className="relative">
                              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 text-lg font-bold text-white">
                                {user.displayName?.charAt(0).toUpperCase() || user.email?.charAt(0).toUpperCase() || "U"}
                              </div>
                              <div className={`absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-white ${isOnline ? 'bg-emerald-500' : 'bg-slate-400'}`}></div>
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="font-semibold text-slate-800 truncate">{user.displayName || "ผู้ใช้งาน"}</div>
                              <div className="text-xs text-slate-500 truncate">{user.email}</div>
                            </div>
                          </div>
                          {/* Status Badge */}
                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${isOnline ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                              <span className={`h-2 w-2 rounded-full ${isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`}></span>
                              {isOnline ? 'ออนไลน์' : 'ออฟไลน์'}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                              {getRoleIcon(userProfile?.role)} {getRoleLabel(userProfile?.role)}
                            </span>
                            {team && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-700">
                                👥 {getTeamLabel(team)}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Menu Items */}
                        <div className="p-2">
                          <Link
                            href="/settings?tab=profile"
                            onClick={() => setShowUserMenu(false)}
                            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-slate-700 transition-colors hover:bg-slate-100"
                          >
                            <span className="text-lg">👤</span>
                            <span>โปรไฟล์ของฉัน</span>
                          </Link>
                          <Link
                            href="/settings?tab=system"
                            onClick={() => setShowUserMenu(false)}
                            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-slate-700 transition-colors hover:bg-slate-100"
                          >
                            <span className="text-lg">⚙️</span>
                            <span>ตั้งค่าระบบ</span>
                          </Link>
                          <Link
                            href="/settings?tab=notifications"
                            onClick={() => setShowUserMenu(false)}
                            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-slate-700 transition-colors hover:bg-slate-100"
                          >
                            <span className="text-lg">🔔</span>
                            <span>การแจ้งเตือน</span>
                          </Link>
                          <Link
                            href="/help"
                            onClick={() => setShowUserMenu(false)}
                            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-slate-700 transition-colors hover:bg-slate-100"
                          >
                            <span className="text-lg">❓</span>
                            <span>ช่วยเหลือ</span>
                          </Link>
                        </div>

                        {/* Logout */}
                        <div className="border-t border-slate-100 p-2">
                          <button
                            onClick={() => {
                              setShowUserMenu(false);
                              signOut(auth);
                            }}
                            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-red-600 transition-colors hover:bg-red-50"
                          >
                            <span className="text-lg">🚪</span>
                            <span>ออกจากระบบ</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
        </div>

        {/* Mobile Nav */}
        <nav className="lg:hidden flex items-center gap-1 px-4 py-2 overflow-x-auto border-t border-slate-200/70 bg-white/80 backdrop-blur">
          {NAV_ITEMS.filter((item) => can(item.feature, "read")).map((item) => {
            const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                className={[
                  "shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-all",
                  isActive
                    ? "bg-slate-900 text-white shadow-sm"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900",
                ].join(" ")}
              >
                {item.icon}
              </Link>
            );
          })}
        </nav>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-6 relative z-10">
        {children}
      </main>
    </div>
  );
}
