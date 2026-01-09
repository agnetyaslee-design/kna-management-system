"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/useAuth";
import { usePermissions } from "@/lib/usePermissions";
import { AppLayout } from "@/components/AppLayout";
import { db, auth } from "@/lib/firebase";
import { doc, updateDoc, serverTimestamp, getDoc, setDoc } from "firebase/firestore";
import { updateProfile, updatePassword, EmailAuthProvider, reauthenticateWithCredential } from "firebase/auth";
import { COL } from "@/lib/collections";
import { getTeamLabel } from "@/lib/teamService";
import Link from "next/link";

type SettingsTab = "profile" | "notifications" | "system" | "security";

type UserSettings = {
    emailNotifications: boolean;
    pushNotifications: boolean;
    lowStockAlerts: boolean;
    orderNotifications: boolean;
    theme: "light" | "dark" | "auto";
    language: "th" | "en";
    dateFormat: "DD/MM/YYYY" | "MM/DD/YYYY" | "YYYY-MM-DD";
    currencyFormat: "THB" | "USD";
};

const defaultSettings: UserSettings = {
    emailNotifications: true,
    pushNotifications: true,
    lowStockAlerts: true,
    orderNotifications: true,
    theme: "light",
    language: "th",
    dateFormat: "DD/MM/YYYY",
    currencyFormat: "THB",
};

export default function SettingsPage() {
    return (
        <Suspense
            fallback={
                <div className="min-h-screen flex items-center justify-center">
                    <div className="text-sm text-slate-600">กำลังโหลด...</div>
                </div>
            }
        >
            <SettingsContent />
        </Suspense>
    );
}

function SettingsContent() {
    const searchParams = useSearchParams();
    const { user, loading } = useAuth();
    const { user: userProfile, team } = usePermissions();
    const [activeTab, setActiveTab] = useState<SettingsTab>("profile");
    const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const [saving, setSaving] = useState(false);

    // Set active tab from URL query param
    useEffect(() => {
        const tabParam = searchParams.get("tab");
        if (tabParam && ["profile", "notifications", "system", "security"].includes(tabParam)) {
            setActiveTab(tabParam as SettingsTab);
        }
    }, [searchParams]);

    // Profile Form
    const [displayName, setDisplayName] = useState("");
    const [phone, setPhone] = useState("");

    // Settings
    const [settings, setSettings] = useState<UserSettings>(defaultSettings);

    // Password Change
    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    // Load user data
    useEffect(() => {
        if (user) {
            setDisplayName(user.displayName || "");
            loadUserSettings();
        }
    }, [user]);

    useEffect(() => {
        if (userProfile) {
            setPhone((userProfile as any).phone || "");
        }
    }, [userProfile]);

    const loadUserSettings = async () => {
        if (!user) return;
        try {
            const settingsRef = doc(db, COL.users, user.uid, "settings", "preferences");
            const snap = await getDoc(settingsRef);
            if (snap.exists()) {
                setSettings({ ...defaultSettings, ...snap.data() as UserSettings });
            }
        } catch (error) {
            console.error("Error loading settings:", error);
        }
    };

    const saveProfile = async () => {
        if (!user) return;
        setSaving(true);
        setNotice(null);
        try {
            // Update Firebase Auth profile
            await updateProfile(user, { displayName });

            // Update Firestore
            const userRef = doc(db, COL.users, user.uid);
            await updateDoc(userRef, {
                displayName,
                name: displayName,
                phone,
                updatedAt: serverTimestamp(),
            });

            setNotice({ type: "success", text: "บันทึกโปรไฟล์เรียบร้อย" });
        } catch (error: any) {
            setNotice({ type: "error", text: error?.message || "บันทึกไม่สำเร็จ" });
        }
        setSaving(false);
    };

    const saveSettings = async () => {
        if (!user) return;
        setSaving(true);
        setNotice(null);
        try {
            const settingsRef = doc(db, COL.users, user.uid, "settings", "preferences");
            await setDoc(settingsRef, {
                ...settings,
                updatedAt: serverTimestamp(),
            });
            setNotice({ type: "success", text: "บันทึกการตั้งค่าเรียบร้อย" });
        } catch (error: any) {
            setNotice({ type: "error", text: error?.message || "บันทึกไม่สำเร็จ" });
        }
        setSaving(false);
    };

    const changePassword = async () => {
        if (!user || !user.email) return;
        if (newPassword !== confirmPassword) {
            setNotice({ type: "error", text: "รหัสผ่านใหม่ไม่ตรงกัน" });
            return;
        }
        if (newPassword.length < 6) {
            setNotice({ type: "error", text: "รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร" });
            return;
        }

        setSaving(true);
        setNotice(null);
        try {
            // Re-authenticate user
            const credential = EmailAuthProvider.credential(user.email, currentPassword);
            await reauthenticateWithCredential(user, credential);

            // Update password
            await updatePassword(user, newPassword);

            setCurrentPassword("");
            setNewPassword("");
            setConfirmPassword("");
            setNotice({ type: "success", text: "เปลี่ยนรหัสผ่านเรียบร้อย" });
        } catch (error: any) {
            let message = "เปลี่ยนรหัสผ่านไม่สำเร็จ";
            if (error.code === "auth/wrong-password") {
                message = "รหัสผ่านปัจจุบันไม่ถูกต้อง";
            } else if (error.code === "auth/weak-password") {
                message = "รหัสผ่านใหม่ไม่ปลอดภัยพอ";
            }
            setNotice({ type: "error", text: message });
        }
        setSaving(false);
    };

    const tabs = [
        { id: "profile" as SettingsTab, label: "👤 โปรไฟล์", icon: "👤" },
        { id: "notifications" as SettingsTab, label: "🔔 การแจ้งเตือน", icon: "🔔" },
        { id: "system" as SettingsTab, label: "⚙️ ระบบ", icon: "⚙️" },
        { id: "security" as SettingsTab, label: "🔒 ความปลอดภัย", icon: "🔒" },
    ];

    if (loading || !user) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <div className="text-sm text-slate-600">กำลังโหลด...</div>
            </div>
        );
    }

    return (
        <AppLayout>
            <div className="mb-6">
                <h1 className="text-2xl font-bold text-slate-800">⚙️ ตั้งค่าระบบ</h1>
                <p className="text-slate-500">จัดการโปรไฟล์และการตั้งค่าต่างๆ</p>
            </div>

            {notice && (
                <div
                    className={[
                        "mb-4 rounded-xl border p-4 text-sm",
                        notice.type === "success"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                            : "border-red-200 bg-red-50 text-red-700",
                    ].join(" ")}
                >
                    {notice.text}
                </div>
            )}

            <div className="grid gap-6 lg:grid-cols-4">
                {/* Sidebar */}
                <div className="lg:col-span-1">
                    <div className="rounded-2xl border bg-white p-4 shadow-sm">
                        <nav className="space-y-1">
                            {tabs.map((tab) => (
                                <button
                                    key={tab.id}
                                    onClick={() => setActiveTab(tab.id)}
                                    className={[
                                        "w-full flex items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-medium transition-all",
                                        activeTab === tab.id
                                            ? "bg-blue-100 text-blue-700"
                                            : "text-slate-600 hover:bg-slate-100",
                                    ].join(" ")}
                                >
                                    <span className="text-lg">{tab.icon}</span>
                                    <span className="hidden sm:inline lg:inline">{tab.label.split(" ")[1]}</span>
                                </button>
                            ))}
                        </nav>
                    </div>
                </div>

                {/* Content */}
                <div className="lg:col-span-3">
                    {/* Profile Tab */}
                    {activeTab === "profile" && (
                        <div className="rounded-2xl border bg-white p-6 shadow-sm">
                            <h2 className="text-lg font-bold text-slate-800 mb-6">โปรไฟล์ของฉัน</h2>

                            {/* User Card */}
                            <div className="mb-6 flex items-center gap-4 p-4 rounded-xl bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-100">
                                <div className="relative">
                                    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-2xl font-bold text-white">
                                        {displayName?.charAt(0).toUpperCase() || user.email?.charAt(0).toUpperCase() || "U"}
                                    </div>
                                    <div className="absolute -bottom-1 -right-1 h-5 w-5 rounded-full border-3 border-white bg-emerald-500"></div>
                                </div>
                                <div>
                                    <div className="font-semibold text-slate-800">{displayName || "ผู้ใช้งาน"}</div>
                                    <div className="text-sm text-slate-500">{user.email}</div>
                                    <div className="mt-1 flex items-center gap-2">
                                        <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700">
                                            {userProfile?.role || "Staff"}
                                        </span>
                                        {team && (
                                            <span className="inline-flex items-center gap-1 rounded-full bg-purple-100 px-2 py-0.5 text-xs font-medium text-purple-700">
                                                {getTeamLabel(team)}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Form */}
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">ชื่อที่แสดง</label>
                                    <input
                                        type="text"
                                        value={displayName}
                                        onChange={(e) => setDisplayName(e.target.value)}
                                        className="w-full rounded-xl border border-slate-200 px-4 py-3 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
                                        placeholder="ชื่อ-นามสกุล"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">อีเมล</label>
                                    <input
                                        type="email"
                                        value={user.email || ""}
                                        disabled
                                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-500"
                                    />
                                    <p className="mt-1 text-xs text-slate-400">ไม่สามารถเปลี่ยนอีเมลได้</p>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">เบอร์โทรศัพท์</label>
                                    <input
                                        type="tel"
                                        value={phone}
                                        onChange={(e) => setPhone(e.target.value)}
                                        className="w-full rounded-xl border border-slate-200 px-4 py-3 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
                                        placeholder="08X-XXX-XXXX"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">User ID</label>
                                    <input
                                        type="text"
                                        value={user.uid}
                                        disabled
                                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-500 font-mono text-sm"
                                    />
                                </div>

                                <button
                                    onClick={saveProfile}
                                    disabled={saving}
                                    className="mt-4 w-full rounded-xl bg-blue-600 px-4 py-3 font-medium text-white shadow-lg shadow-blue-200 transition-all hover:bg-blue-700 disabled:opacity-50"
                                >
                                    {saving ? "กำลังบันทึก..." : "💾 บันทึกโปรไฟล์"}
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Notifications Tab */}
                    {activeTab === "notifications" && (
                        <div className="rounded-2xl border bg-white p-6 shadow-sm">
                            <h2 className="text-lg font-bold text-slate-800 mb-6">การแจ้งเตือน</h2>

                            <div className="space-y-4">
                                <div className="flex items-center justify-between p-4 rounded-xl bg-slate-50">
                                    <div>
                                        <div className="font-medium text-slate-800">📧 Email Notifications</div>
                                        <div className="text-sm text-slate-500">รับการแจ้งเตือนทาง Email</div>
                                    </div>
                                    <label className="relative inline-flex items-center cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={settings.emailNotifications}
                                            onChange={(e) => setSettings({ ...settings, emailNotifications: e.target.checked })}
                                            className="sr-only peer"
                                        />
                                        <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-100 rounded-full peer peer-checked:after:translate-x-full peer-checked:bg-blue-600 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all"></div>
                                    </label>
                                </div>

                                <div className="flex items-center justify-between p-4 rounded-xl bg-slate-50">
                                    <div>
                                        <div className="font-medium text-slate-800">🔔 Push Notifications</div>
                                        <div className="text-sm text-slate-500">รับการแจ้งเตือนแบบ Push</div>
                                    </div>
                                    <label className="relative inline-flex items-center cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={settings.pushNotifications}
                                            onChange={(e) => setSettings({ ...settings, pushNotifications: e.target.checked })}
                                            className="sr-only peer"
                                        />
                                        <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-100 rounded-full peer peer-checked:after:translate-x-full peer-checked:bg-blue-600 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all"></div>
                                    </label>
                                </div>

                                <div className="flex items-center justify-between p-4 rounded-xl bg-slate-50">
                                    <div>
                                        <div className="font-medium text-slate-800">📦 Low Stock Alerts</div>
                                        <div className="text-sm text-slate-500">แจ้งเตือนเมื่อสินค้าใกล้หมด</div>
                                    </div>
                                    <label className="relative inline-flex items-center cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={settings.lowStockAlerts}
                                            onChange={(e) => setSettings({ ...settings, lowStockAlerts: e.target.checked })}
                                            className="sr-only peer"
                                        />
                                        <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-100 rounded-full peer peer-checked:after:translate-x-full peer-checked:bg-blue-600 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all"></div>
                                    </label>
                                </div>

                                <div className="flex items-center justify-between p-4 rounded-xl bg-slate-50">
                                    <div>
                                        <div className="font-medium text-slate-800">📝 Order Notifications</div>
                                        <div className="text-sm text-slate-500">แจ้งเตือนเมื่อมีออเดอร์ใหม่</div>
                                    </div>
                                    <label className="relative inline-flex items-center cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={settings.orderNotifications}
                                            onChange={(e) => setSettings({ ...settings, orderNotifications: e.target.checked })}
                                            className="sr-only peer"
                                        />
                                        <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-100 rounded-full peer peer-checked:after:translate-x-full peer-checked:bg-blue-600 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all"></div>
                                    </label>
                                </div>

                                <button
                                    onClick={saveSettings}
                                    disabled={saving}
                                    className="mt-4 w-full rounded-xl bg-blue-600 px-4 py-3 font-medium text-white shadow-lg shadow-blue-200 transition-all hover:bg-blue-700 disabled:opacity-50"
                                >
                                    {saving ? "กำลังบันทึก..." : "💾 บันทึกการตั้งค่า"}
                                </button>
                            </div>
                        </div>
                    )}

                    {/* System Tab */}
                    {activeTab === "system" && (
                        <div className="rounded-2xl border bg-white p-6 shadow-sm">
                            <h2 className="text-lg font-bold text-slate-800 mb-6">ตั้งค่าระบบ</h2>

                            <div className="space-y-4">
                                <div className="p-4 rounded-xl bg-slate-50">
                                    <label className="block text-sm font-medium text-slate-700 mb-2">🌐 ภาษา</label>
                                    <select
                                        value={settings.language}
                                        onChange={(e) => setSettings({ ...settings, language: e.target.value as "th" | "en" })}
                                        className="w-full rounded-xl border border-slate-200 px-4 py-3 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
                                    >
                                        <option value="th">🇹🇭 ไทย</option>
                                        <option value="en">🇺🇸 English</option>
                                    </select>
                                </div>

                                <div className="p-4 rounded-xl bg-slate-50">
                                    <label className="block text-sm font-medium text-slate-700 mb-2">🎨 ธีม</label>
                                    <div className="grid grid-cols-3 gap-2">
                                        {[
                                            { value: "light", label: "☀️ Light", bg: "bg-white" },
                                            { value: "dark", label: "🌙 Dark", bg: "bg-slate-800" },
                                            { value: "auto", label: "💻 Auto", bg: "bg-gradient-to-r from-white to-slate-800" },
                                        ].map((theme) => (
                                            <button
                                                key={theme.value}
                                                onClick={() => setSettings({ ...settings, theme: theme.value as "light" | "dark" | "auto" })}
                                                className={[
                                                    "rounded-xl border-2 p-3 text-center text-sm font-medium transition-all",
                                                    settings.theme === theme.value
                                                        ? "border-blue-500 bg-blue-50 text-blue-700"
                                                        : "border-slate-200 text-slate-600 hover:border-slate-300",
                                                ].join(" ")}
                                            >
                                                {theme.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="p-4 rounded-xl bg-slate-50">
                                    <label className="block text-sm font-medium text-slate-700 mb-2">📅 รูปแบบวันที่</label>
                                    <select
                                        value={settings.dateFormat}
                                        onChange={(e) => setSettings({ ...settings, dateFormat: e.target.value as UserSettings["dateFormat"] })}
                                        className="w-full rounded-xl border border-slate-200 px-4 py-3 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
                                    >
                                        <option value="DD/MM/YYYY">DD/MM/YYYY (31/12/2024)</option>
                                        <option value="MM/DD/YYYY">MM/DD/YYYY (12/31/2024)</option>
                                        <option value="YYYY-MM-DD">YYYY-MM-DD (2024-12-31)</option>
                                    </select>
                                </div>

                                <div className="p-4 rounded-xl bg-slate-50">
                                    <label className="block text-sm font-medium text-slate-700 mb-2">💰 สกุลเงิน</label>
                                    <select
                                        value={settings.currencyFormat}
                                        onChange={(e) => setSettings({ ...settings, currencyFormat: e.target.value as "THB" | "USD" })}
                                        className="w-full rounded-xl border border-slate-200 px-4 py-3 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
                                    >
                                        <option value="THB">🇹🇭 บาท (THB)</option>
                                        <option value="USD">🇺🇸 ดอลลาร์ (USD)</option>
                                    </select>
                                </div>

                                <button
                                    onClick={saveSettings}
                                    disabled={saving}
                                    className="mt-4 w-full rounded-xl bg-blue-600 px-4 py-3 font-medium text-white shadow-lg shadow-blue-200 transition-all hover:bg-blue-700 disabled:opacity-50"
                                >
                                    {saving ? "กำลังบันทึก..." : "💾 บันทึกการตั้งค่า"}
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Security Tab */}
                    {activeTab === "security" && (
                        <div className="space-y-6">
                            {/* Change Password */}
                            <div className="rounded-2xl border bg-white p-6 shadow-sm">
                                <h2 className="text-lg font-bold text-slate-800 mb-6">🔑 เปลี่ยนรหัสผ่าน</h2>

                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-1">รหัสผ่านปัจจุบัน</label>
                                        <input
                                            type="password"
                                            value={currentPassword}
                                            onChange={(e) => setCurrentPassword(e.target.value)}
                                            className="w-full rounded-xl border border-slate-200 px-4 py-3 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
                                            placeholder="••••••••"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-1">รหัสผ่านใหม่</label>
                                        <input
                                            type="password"
                                            value={newPassword}
                                            onChange={(e) => setNewPassword(e.target.value)}
                                            className="w-full rounded-xl border border-slate-200 px-4 py-3 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
                                            placeholder="••••••••"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-1">ยืนยันรหัสผ่านใหม่</label>
                                        <input
                                            type="password"
                                            value={confirmPassword}
                                            onChange={(e) => setConfirmPassword(e.target.value)}
                                            className="w-full rounded-xl border border-slate-200 px-4 py-3 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
                                            placeholder="••••••••"
                                        />
                                    </div>

                                    <button
                                        onClick={changePassword}
                                        disabled={saving || !currentPassword || !newPassword || !confirmPassword}
                                        className="mt-4 w-full rounded-xl bg-amber-500 px-4 py-3 font-medium text-white shadow-lg shadow-amber-200 transition-all hover:bg-amber-600 disabled:opacity-50"
                                    >
                                        {saving ? "กำลังเปลี่ยน..." : "🔒 เปลี่ยนรหัสผ่าน"}
                                    </button>
                                </div>
                            </div>

                            {/* Session Info */}
                            <div className="rounded-2xl border bg-white p-6 shadow-sm">
                                <h2 className="text-lg font-bold text-slate-800 mb-4">📱 เซสชันปัจจุบัน</h2>
                                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4">
                                    <div className="flex items-center gap-3">
                                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100">
                                            <span className="text-lg">💻</span>
                                        </div>
                                        <div className="flex-1">
                                            <div className="font-medium text-slate-800">อุปกรณ์ปัจจุบัน</div>
                                            <div className="text-sm text-slate-500">เข้าสู่ระบบอยู่</div>
                                        </div>
                                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-700">
                                            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span>
                                            Active
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* 2FA Notice */}
                            <div className="rounded-2xl border border-blue-200 bg-blue-50 p-6">
                                <div className="flex items-start gap-4">
                                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100">
                                        <span className="text-lg">🔐</span>
                                    </div>
                                    <div>
                                        <h3 className="font-medium text-blue-800">Two-Factor Authentication</h3>
                                        <p className="mt-1 text-sm text-blue-600">เพิ่มความปลอดภัยด้วยการยืนยันตัวตน 2 ขั้นตอน</p>
                                        <button className="mt-3 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-all hover:bg-blue-700" disabled>
                                            เร็วๆ นี้
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
