"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useRef, useEffect } from "react";
import { signOut } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { useAuth } from "@/lib/useAuth";
import { usePermissions } from "@/lib/usePermissions";
import { getTeamLabel } from "@/lib/teamService";
import { isSuperAdmin } from "@/lib/permissions";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { COL } from "@/lib/collections";

const NAV_ITEMS = [
  { href: "/dashboard", label: "📊 ภาพรวม", icon: "📊" },
  { href: "/marketing", label: "🎯 การตลาด", icon: "🎯" },
  { href: "/sales", label: "💰 การขาย", icon: "💰" },
  { href: "/stock", label: "📦 สต็อก", icon: "📦" },
  { href: "/orders", label: "📝 ออเดอร์", icon: "📝" },
  { href: "/clinics", label: "🏥 คลินิก", icon: "🏥" },
  { href: "/team", label: "👥 ทีมงาน", icon: "👥" },
  { href: "/reports", label: "📈 รายงาน", icon: "📈" },
];

// Role labels mapping
const getRoleLabel = (role?: string): string => {
  const roleLabels: Record<string, string> = {
    admin: "Admin",
    manager: "Manager",
    staff: "Staff",
    sales: "Sales",
    marketing: "Marketing",
  };
  return roleLabels[role?.toLowerCase() || ""] || role || "Staff";
};

// Role icon mapping
const getRoleIcon = (role?: string): string => {
  const roleIcons: Record<string, string> = {
    admin: "👑",
    manager: "💼",
    staff: "👤",
    sales: "💰",
    marketing: "🎯",
  };
  return roleIcons[role?.toLowerCase() || ""] || "👤";
};

export function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { user: userProfile, team, loading: profileLoading } = usePermissions();
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const menuRef = useRef<HTMLDivElement>(null);

  // Check if user is super admin (bypass all restrictions)
  const userIsSuperAdmin = isSuperAdmin(user?.email);

  // Check if user is admin (can access admin pages)
  const isAdmin = team === "operations" || team === "management" || userIsSuperAdmin;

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

    // Super admin bypass - always allowed
    if (userIsSuperAdmin) return;

    // If user has team, don't redirect
    if (team) return;

    // Only redirect if user is logged in but has no team
    // Add a delay to ensure Firestore data has time to load
    if (user && !team) {
      const timeout = setTimeout(() => {
        console.log("[AppLayout] User has no team, redirecting to pending-approval");
        router.replace('/pending-approval');
      }, 500); // Wait 500ms before redirecting

      return () => clearTimeout(timeout);
    }
  }, [authLoading, profileLoading, user, team, router, isLoginPage, isPendingPage, isDesignPage, userIsSuperAdmin]);

  // If on special pages, just render children
  if (isDesignPage || isPendingPage) {
    return <>{children}</>;
  }

  // Show loading while checking auth
  if (authLoading || profileLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-blue-50">
        <div className="text-center">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-blue-600 border-t-transparent mx-auto"></div>
          <p className="mt-4 text-slate-600">กำลังตรวจสอบ...</p>
        </div>
      </div>
    );
  }

  // If user has no team and is not super admin, show loading (waiting for redirect or data)
  if (user && !team && !userIsSuperAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-blue-50">
        <div className="text-center">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-blue-600 border-t-transparent mx-auto"></div>
          <p className="mt-4 text-slate-600">กำลังตรวจสอบสิทธิ์...</p>
        </div>
      </div>
    );
  }

  // Layout ปกติสำหรับหน้าอื่นๆ
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-indigo-50/50">
      {/* Modern Header */}
      <header className="sticky top-0 z-50 border-b border-white/50 bg-white/70 backdrop-blur-xl shadow-sm">
        <div className="mx-auto max-w-7xl px-4">
          <div className="flex items-center justify-between h-16">
            {/* Logo */}
            <Link href="/dashboard" className="flex items-center gap-3 group">
              <div className="relative">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-600 text-lg font-bold text-white shadow-lg shadow-blue-500/30 group-hover:shadow-xl group-hover:shadow-blue-500/40 transition-all group-hover:scale-105">
                  K
                </div>
                <div className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-emerald-500 border-2 border-white animate-pulse" />
              </div>
              <div className="hidden sm:block">
                <div className="text-[10px] font-bold text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-indigo-600 uppercase tracking-wider">K.N.A. Inter Pharma</div>
                <div className="text-sm font-semibold text-slate-800">Management System</div>
              </div>
            </Link>

            {/* Navigation Pills */}
            <nav className="hidden lg:flex items-center">
              <div className="flex items-center bg-slate-100/80 rounded-full p-1 gap-0.5">
                {NAV_ITEMS.map((item) => {
                  const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={[
                        "relative px-3.5 py-2 rounded-full text-sm font-medium transition-all duration-200 flex items-center gap-1.5",
                        isActive
                          ? "bg-white text-blue-600 shadow-md shadow-blue-500/10"
                          : "text-slate-600 hover:text-slate-900 hover:bg-white/50",
                      ].join(" ")}
                    >
                      <span className="text-base">{item.icon}</span>
                      <span className="hidden xl:inline">{item.label.replace(item.icon + " ", "")}</span>
                      {isActive && (
                        <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-blue-600" />
                      )}
                    </Link>
                  );
                })}
              </div>

              {/* Admin Button - Separate */}
              {isAdmin && (
                <Link
                  href="/admin/users"
                  className={[
                    "ml-2 px-4 py-2 rounded-full text-sm font-medium transition-all duration-200 flex items-center gap-1.5",
                    pathname.startsWith("/admin")
                      ? "bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-lg shadow-amber-500/30"
                      : "bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200/50",
                  ].join(" ")}
                >
                  <span>👑</span>
                  <span>Admin</span>
                </Link>
              )}
            </nav>

            {/* Right Side Actions */}
            <div className="flex items-center gap-2">
              {user && (
                <>
                  {/* Settings Button */}
                  <Link
                    href="/settings"
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition-all hover:bg-slate-200 hover:text-blue-600 hover:scale-105"
                    title="ตั้งค่าระบบ"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                  </Link>

                  {/* User Profile Button */}
                  <div className="relative" ref={menuRef}>
                    <button
                      onClick={() => setShowUserMenu(!showUserMenu)}
                      className="flex items-center gap-2.5 rounded-full border border-slate-200/80 bg-white pl-1.5 pr-3 py-1.5 shadow-sm transition-all hover:shadow-md hover:border-blue-200 group"
                    >
                      {/* Avatar */}
                      <div className="relative">
                        {user.photoURL ? (
                          <img
                            src={user.photoURL}
                            alt=""
                            className="h-8 w-8 rounded-full object-cover ring-2 ring-white"
                          />
                        ) : (
                          <div className="h-8 w-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white text-sm font-bold ring-2 ring-white">
                            {user.displayName?.charAt(0) || user.email?.charAt(0) || "U"}
                          </div>
                        )}
                        <div className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white ${isOnline ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                      </div>

                      {/* Name & Role */}
                      <div className="hidden md:block text-left">
                        <div className="text-sm font-semibold text-slate-800 leading-tight group-hover:text-blue-600 transition-colors">
                          {user.displayName || user.email?.split("@")[0]}
                        </div>
                        <div className="flex items-center gap-1">
                          <span className={[
                            "inline-flex items-center gap-0.5 text-[10px] font-medium px-1.5 py-0.5 rounded-full",
                            team === "management" ? "bg-purple-100 text-purple-700" :
                              team === "operations" ? "bg-blue-100 text-blue-700" :
                                team === "marketing" ? "bg-pink-100 text-pink-700" :
                                  team === "sales" ? "bg-emerald-100 text-emerald-700" :
                                    "bg-slate-100 text-slate-600"
                          ].join(" ")}>
                            {team ? getTeamLabel(team) : "Staff"}
                          </span>
                        </div>
                      </div>

                      {/* Dropdown Arrow */}
                      <svg className={`w-4 h-4 text-slate-400 transition-transform ${showUserMenu ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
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
                              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-lg font-bold text-white">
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
                            <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2.5 py-1 text-xs font-medium text-blue-700">
                              {getRoleIcon(userProfile?.role)} {getRoleLabel(userProfile?.role)}
                            </span>
                            {team && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-purple-100 px-2.5 py-1 text-xs font-medium text-purple-700">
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

        {/* Mobile Nav */}
        <nav className="lg:hidden flex items-center gap-1 px-4 py-2 overflow-x-auto border-t border-slate-100">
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