"use client";

import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { COL } from "@/lib/collections";
import { useAuth } from "@/lib/useAuth";

export default function PendingApprovalPage() {
    const router = useRouter();
    const { user, loading } = useAuth();
    const [userRole, setUserRole] = useState<string | null>(null);
    const [checkingStatus, setCheckingStatus] = useState(true);
    const [isRedirecting, setIsRedirecting] = useState(false);
    const hasRedirected = useRef(false);

    // Listen directly to user document for real-time team updates
    useEffect(() => {
        if (!user) {
            setCheckingStatus(false);
            return;
        }

        console.log("[PendingApproval] Setting up real-time listener for user:", user.uid);

        const unsub = onSnapshot(
            doc(db, COL.users, user.uid),
            (snap) => {
                if (snap.exists()) {
                    const data = snap.data();
                    const role = typeof data.role === "string" ? data.role : null;
                    console.log("[PendingApproval] User data updated, role:", role);
                    setUserRole(role);
                } else {
                    console.log("[PendingApproval] User document not found");
                    setUserRole(null);
                }
                setCheckingStatus(false);
            },
            (error) => {
                console.error("[PendingApproval] Error listening to user:", error);
                setCheckingStatus(false);
            }
        );

        return () => unsub();
    }, [user]);

    // Handle redirect when user gets team assigned
    useEffect(() => {
        if (loading || checkingStatus) return;

        // Redirect to login if not logged in
        if (!user) {
            console.log("[PendingApproval] No user, redirecting to login");
            router.replace("/login");
            return;
        }

        // Redirect to dashboard if user has team
        if (userRole && !hasRedirected.current) {
            hasRedirected.current = true;
            console.log("[PendingApproval] User approved! Role:", userRole);
            setIsRedirecting(true);

            // Small delay to show success animation
            setTimeout(() => {
                window.location.href = "/dashboard"; // Force full page reload
            }, 1500);
        }
    }, [loading, checkingStatus, user, userRole, router]);

    const handleSignOut = async () => {
        await signOut(auth);
        router.replace("/login");
    };

    const handleRefresh = () => {
        window.location.reload();
    };

    // Show redirecting state when approved
    if (isRedirecting) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 to-indigo-950">
                <div className="text-center">
                    <div className="w-24 h-24 rounded-full bg-gradient-to-br from-emerald-400 to-green-500 flex items-center justify-center mx-auto mb-6 animate-pulse">
                        <span className="text-5xl">✅</span>
                    </div>
                    <h2 className="text-2xl font-bold text-white mb-2">อนุมัติแล้ว!</h2>
                    <p className="text-white/60">กำลังนำคุณไปยังระบบ...</p>
                    <div className="mt-4 h-2 w-48 bg-white/20 rounded-full overflow-hidden mx-auto">
                        <div className="h-full bg-emerald-500 rounded-full animate-pulse" style={{ width: '100%' }}></div>
                    </div>
                </div>
            </div>
        );
    }

    if (loading || checkingStatus) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 to-indigo-950">
                <div className="text-center">
                    <div className="h-12 w-12 animate-spin rounded-full border-4 border-blue-400 border-t-transparent mx-auto"></div>
                    <p className="mt-4 text-white/60">กำลังตรวจสอบสถานะ...</p>
                </div>
            </div>
        );
    }

    return (
        <main className="min-h-screen flex items-center justify-center p-6 overflow-hidden relative bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900">
            {/* Background Effects */}
            <div className="absolute inset-0 overflow-hidden">
                <div className="absolute w-96 h-96 rounded-full blur-3xl opacity-20 bg-amber-500 -top-48 -left-48 animate-pulse"></div>
                <div className="absolute w-80 h-80 rounded-full blur-3xl opacity-20 bg-blue-500 bottom-20 right-20"></div>
                <div className="absolute w-64 h-64 rounded-full blur-3xl opacity-15 bg-purple-500 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"></div>
            </div>

            {/* Grid Pattern */}
            <div
                className="absolute inset-0 opacity-10"
                style={{
                    backgroundImage: `
                        linear-gradient(rgba(255, 255, 255, 0.1) 1px, transparent 1px),
                        linear-gradient(90deg, rgba(255, 255, 255, 0.1) 1px, transparent 1px)
                    `,
                    backgroundSize: "50px 50px",
                }}
            />

            {/* Card */}
            <div className="relative w-full max-w-md z-10">
                <div className="rounded-3xl border border-white/10 bg-white/5 backdrop-blur-xl p-8 shadow-2xl">
                    {/* Icon */}
                    <div className="flex justify-center mb-6">
                        <div className="relative">
                            <div className="w-24 h-24 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shadow-lg shadow-amber-500/30">
                                <span className="text-5xl">⏳</span>
                            </div>
                            <div className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-amber-500 flex items-center justify-center border-4 border-slate-900 animate-bounce">
                                <span className="text-sm">🔔</span>
                            </div>
                        </div>
                    </div>

                    {/* Title */}
                    <div className="text-center mb-8">
                        <h1 className="text-2xl font-bold text-white mb-2">
                            รอการอนุมัติ
                        </h1>
                        <p className="text-white/60">
                            บัญชีของคุณกำลังรอการอนุมัติจาก Admin
                        </p>
                    </div>

                    {/* User Info */}
                    <div className="space-y-3 mb-8">
                        <div className="flex items-center gap-4 p-4 rounded-xl bg-white/5 border border-white/10">
                            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-xl font-bold text-white">
                                {user?.displayName?.charAt(0).toUpperCase() || user?.email?.charAt(0).toUpperCase() || "U"}
                            </div>
                            <div className="flex-1 min-w-0">
                                <div className="font-medium text-white truncate">
                                    {user?.displayName || "ผู้ใช้งาน"}
                                </div>
                                <div className="text-sm text-white/50 truncate">
                                    {user?.email}
                                </div>
                            </div>
                        </div>

                        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20">
                            <div className="flex items-start gap-3">
                                <span className="text-xl">ℹ️</span>
                                <div>
                                    <div className="font-medium text-amber-300 text-sm">สถานะ: รอการอนุมัติ</div>
                                    <div className="text-amber-200/70 text-xs mt-1">
                                        หน้านี้จะอัปเดตอัตโนมัติเมื่อ Admin อนุมัติ
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Real-time status indicator */}
                        <div className="flex items-center justify-center gap-2 text-white/40 text-xs">
                            <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
                            กำลังรอการอนุมัติ (Real-time)
                        </div>
                    </div>

                    {/* What happens next */}
                    <div className="mb-8">
                        <h3 className="text-sm font-semibold text-white/80 mb-3">ขั้นตอนถัดไป:</h3>
                        <div className="space-y-2">
                            {[
                                { icon: "1️⃣", text: "Admin ตรวจสอบข้อมูลของคุณ" },
                                { icon: "2️⃣", text: "Admin กำหนดทีมและสิทธิ์การใช้งาน" },
                                { icon: "3️⃣", text: "หน้านี้จะ redirect อัตโนมัติ" },
                            ].map((step, idx) => (
                                <div key={idx} className="flex items-center gap-3 p-3 rounded-lg bg-white/5">
                                    <span className="text-lg">{step.icon}</span>
                                    <span className="text-sm text-white/70">{step.text}</span>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Actions */}
                    <div className="space-y-3">
                        <button
                            onClick={handleRefresh}
                            className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 transition-all"
                        >
                            <span>🔄</span>
                            รีเฟรชหน้า
                        </button>

                        <button
                            onClick={handleSignOut}
                            className="w-full flex items-center justify-center gap-2 px-6 py-3 border border-white/20 text-white/70 rounded-xl font-medium hover:bg-white/10 transition-all"
                        >
                            <span>🚪</span>
                            ออกจากระบบ
                        </button>
                    </div>

                    {/* Footer */}
                    <div className="mt-6 text-center">
                        <p className="text-xs text-white/40">
                            K.N.A. Inter Pharma Management System
                        </p>
                    </div>
                </div>
            </div>
        </main>
    );
}
