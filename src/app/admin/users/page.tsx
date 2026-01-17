"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { collection, onSnapshot, query, orderBy, doc, updateDoc, serverTimestamp, Timestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { COL } from "@/lib/collections";
import { useAuth } from "@/lib/useAuth";
import { usePermissions } from "@/lib/usePermissions";
import { AppLayout } from "@/components/AppLayout";
import { getTeamLabel, getTeamColor, type TeamType } from "@/lib/teamService";
import { isSuperAdmin } from "@/lib/permissions";

type UserRecord = {
    id: string;
    displayName?: string;
    name?: string;
    email?: string;
    phone?: string;
    team?: TeamType;
    role?: string;
    isActive?: boolean;
    isOnline?: boolean;
    photoURL?: string;
    createdAt?: Timestamp;
    lastSeen?: Timestamp;
};

type FilterType = "all" | "pending" | "active" | "inactive";

export default function AdminUsersPage() {
    const router = useRouter();
    const { user, loading } = useAuth();
    const { team, loading: permLoading } = usePermissions();
    const [users, setUsers] = useState<UserRecord[]>([]);
    const [filter, setFilter] = useState<FilterType>("all");
    const [selectedUser, setSelectedUser] = useState<UserRecord | null>(null);
    const [showModal, setShowModal] = useState(false);
    const [saving, setSaving] = useState(false);
    const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

    // Form state for editing user
    const [editForm, setEditForm] = useState({
        displayName: "",
        phone: "",
        team: "" as TeamType | "",
        role: "",
        isActive: true,
    });

    // Check if current user is admin (operations or management) or super admin
    const userIsSuperAdmin = isSuperAdmin(user?.email);
    const isAdmin = team === "operations" || team === "management" || userIsSuperAdmin;

    useEffect(() => {
        if (!loading && !permLoading && !isAdmin) {
            router.replace("/dashboard");
        }
    }, [loading, permLoading, isAdmin, router]);

    // Listen to users collection
    useEffect(() => {
        if (!user || !isAdmin) return;

        const q = query(collection(db, COL.users), orderBy("createdAt", "desc"));
        const unsub = onSnapshot(q, (snap) => {
            setUsers(snap.docs.map((d) => ({ id: d.id, ...d.data() } as UserRecord)));
        });

        return () => unsub();
    }, [user, isAdmin]);

    // Filter users
    const filteredUsers = users.filter((u) => {
        if (filter === "pending") return !u.team;
        if (filter === "active") return u.team && u.isActive !== false;
        if (filter === "inactive") return u.isActive === false;
        return true;
    });

    const pendingCount = users.filter((u) => !u.team).length;
    const activeCount = users.filter((u) => u.team && u.isActive !== false).length;
    const inactiveCount = users.filter((u) => u.isActive === false).length;

    const openUserModal = (userRecord: UserRecord) => {
        setSelectedUser(userRecord);
        setEditForm({
            displayName: userRecord.displayName || userRecord.name || "",
            phone: userRecord.phone || "",
            team: userRecord.team || "",
            role: userRecord.role || "",
            isActive: userRecord.isActive !== false,
        });
        setShowModal(true);
        setNotice(null);
    };

    const saveUser = async () => {
        if (!selectedUser) return;
        setSaving(true);
        setNotice(null);

        try {
            const userRef = doc(db, COL.users, selectedUser.id);
            await updateDoc(userRef, {
                displayName: editForm.displayName,
                name: editForm.displayName,
                phone: editForm.phone,
                team: editForm.team || null,
                role: editForm.role || null,
                isActive: editForm.isActive,
                updatedAt: serverTimestamp(),
            });
            setNotice({ type: "success", text: "บันทึกเรียบร้อย" });
            setTimeout(() => {
                setShowModal(false);
                setSelectedUser(null);
            }, 1000);
        } catch (error: unknown) {
            const message =
                error instanceof Error
                    ? error.message
                    : "บันทึกไม่สำเร็จ";
            setNotice({ type: "error", text: message });
        }
        setSaving(false);
    };

    const quickApprove = async (userRecord: UserRecord, teamValue: TeamType) => {
        try {
            const userRef = doc(db, COL.users, userRecord.id);
            await updateDoc(userRef, {
                team: teamValue,
                role: "staff",
                isActive: true,
                updatedAt: serverTimestamp(),
            });
        } catch (error) {
            console.error("Quick approve error:", error);
        }
    };

    const formatDate = (ts: Timestamp | Date | string | number | null | undefined) => {
        if (!ts) return "-";
        try {
            const d = ts instanceof Timestamp
                ? ts.toDate()
                : ts instanceof Date
                    ? ts
                    : new Date(ts);
            return d.toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
        } catch {
            return "-";
        }
    };

    if (loading || permLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <div className="text-sm text-slate-600">กำลังโหลด...</div>
            </div>
        );
    }

    if (!isAdmin) {
        return null;
    }

    return (
        <AppLayout>
            <div className="space-y-6">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold text-slate-800">👑 จัดการผู้ใช้งาน</h1>
                        <p className="text-slate-500">อนุมัติและกำหนดสิทธิ์ผู้ใช้ทั้งหมด</p>
                    </div>
                    {pendingCount > 0 && (
                        <div className="flex items-center gap-2 px-4 py-2 bg-amber-100 text-amber-800 rounded-xl border border-amber-200">
                            <span className="text-xl animate-bounce">🔔</span>
                            <span className="font-medium">{pendingCount} รายการรออนุมัติ</span>
                        </div>
                    )}
                </div>

                {/* Stats */}
                <div className="grid gap-4 sm:grid-cols-4">
                    <div className="rounded-2xl border bg-white p-4 shadow-sm">
                        <div className="text-sm text-slate-500">ทั้งหมด</div>
                        <div className="text-2xl font-bold text-slate-800">{users.length}</div>
                    </div>
                    <div className="rounded-2xl border bg-amber-50 border-amber-200 p-4 shadow-sm">
                        <div className="text-sm text-amber-600">รออนุมัติ</div>
                        <div className="text-2xl font-bold text-amber-700">{pendingCount}</div>
                    </div>
                    <div className="rounded-2xl border bg-emerald-50 border-emerald-200 p-4 shadow-sm">
                        <div className="text-sm text-emerald-600">Active</div>
                        <div className="text-2xl font-bold text-emerald-700">{activeCount}</div>
                    </div>
                    <div className="rounded-2xl border bg-slate-50 p-4 shadow-sm">
                        <div className="text-sm text-slate-500">Inactive</div>
                        <div className="text-2xl font-bold text-slate-600">{inactiveCount}</div>
                    </div>
                </div>

                {/* Filter */}
                <div className="flex flex-wrap gap-2">
                    {[
                        { value: "all" as FilterType, label: "ทั้งหมด", count: users.length },
                        { value: "pending" as FilterType, label: "รออนุมัติ", count: pendingCount },
                        { value: "active" as FilterType, label: "Active", count: activeCount },
                        { value: "inactive" as FilterType, label: "Inactive", count: inactiveCount },
                    ].map((f) => (
                        <button
                            key={f.value}
                            onClick={() => setFilter(f.value)}
                            className={[
                                "px-4 py-2 rounded-xl text-sm font-medium transition-all",
                                filter === f.value
                                    ? "bg-blue-600 text-white shadow-lg shadow-blue-200"
                                    : "bg-white text-slate-600 border hover:bg-slate-50",
                            ].join(" ")}
                        >
                            {f.label} ({f.count})
                        </button>
                    ))}
                </div>

                {/* Users Table */}
                <div className="rounded-2xl border bg-white shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead className="bg-slate-50 border-b">
                                <tr>
                                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-600 uppercase">ผู้ใช้</th>
                                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-600 uppercase">Email</th>
                                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-600 uppercase">Team</th>
                                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-600 uppercase">Role</th>
                                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-600 uppercase">Status</th>
                                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-600 uppercase">สร้างเมื่อ</th>
                                    <th className="text-right px-4 py-3 text-xs font-semibold text-slate-600 uppercase">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {filteredUsers.map((u) => (
                                    <tr key={u.id} className="hover:bg-slate-50 transition-colors">
                                        <td className="px-4 py-3">
                                            <div className="flex items-center gap-3">
                                                <div className="relative">
                                                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-bold">
                                                        {(u.displayName || u.name || u.email)?.charAt(0).toUpperCase() || "?"}
                                                    </div>
                                                    <div className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white ${u.isOnline ? "bg-emerald-500" : "bg-slate-400"}`}></div>
                                                </div>
                                                <div className="font-medium text-slate-800">{u.displayName || u.name || "-"}</div>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3 text-sm text-slate-600">{u.email || "-"}</td>
                                        <td className="px-4 py-3">
                                            {u.team ? (
                                                <span className={`px-2 py-1 rounded-full text-xs font-medium ${getTeamColor(u.team)}`}>
                                                    {getTeamLabel(u.team)}
                                                </span>
                                            ) : (
                                                <span className="px-2 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-700">
                                                    ⏳ รออนุมัติ
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-sm text-slate-600">{u.role || "-"}</td>
                                        <td className="px-4 py-3">
                                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${u.isActive !== false ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                                                {u.isActive !== false ? "Active" : "Inactive"}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 text-sm text-slate-500">{formatDate(u.createdAt)}</td>
                                        <td className="px-4 py-3 text-right">
                                            <div className="flex items-center justify-end gap-2">
                                                {!u.team && (
                                                    <div className="flex gap-1">
                                                        <button
                                                            onClick={() => quickApprove(u, "sales")}
                                                            className="px-2 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50 rounded transition-colors"
                                                            title="อนุมัติเป็น Sales"
                                                        >
                                                            Sales
                                                        </button>
                                                        <button
                                                            onClick={() => quickApprove(u, "marketing")}
                                                            className="px-2 py-1 text-xs font-medium text-purple-600 hover:bg-purple-50 rounded transition-colors"
                                                            title="อนุมัติเป็น Marketing"
                                                        >
                                                            Mkt
                                                        </button>
                                                    </div>
                                                )}
                                                <button
                                                    onClick={() => openUserModal(u)}
                                                    className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                                                >
                                                    ✏️ แก้ไข
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {filteredUsers.length === 0 && (
                        <div className="p-12 text-center text-slate-400">
                            <div className="text-4xl mb-4">👤</div>
                            <div>ไม่พบผู้ใช้ในหมวดนี้</div>
                        </div>
                    )}
                </div>
            </div>

            {/* Edit User Modal */}
            {showModal && selectedUser && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
                    <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl">
                        <div className="p-6 border-b">
                            <h2 className="text-lg font-bold text-slate-800">แก้ไขข้อมูลผู้ใช้</h2>
                        </div>

                        <div className="p-6 space-y-4">
                            {notice && (
                                <div className={`p-3 rounded-xl text-sm ${notice.type === "success" ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-red-50 text-red-700 border border-red-200"}`}>
                                    {notice.text}
                                </div>
                            )}

                            <div className="flex items-center gap-4 p-4 bg-slate-50 rounded-xl">
                                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-bold text-lg">
                                    {(selectedUser.displayName || selectedUser.email)?.charAt(0).toUpperCase() || "?"}
                                </div>
                                <div>
                                    <div className="font-medium text-slate-800">{selectedUser.email}</div>
                                    <div className="text-xs text-slate-500">UID: {selectedUser.id}</div>
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">ชื่อที่แสดง</label>
                                <input
                                    type="text"
                                    value={editForm.displayName}
                                    onChange={(e) => setEditForm({ ...editForm, displayName: e.target.value })}
                                    className="w-full rounded-xl border px-4 py-2.5 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">เบอร์โทรศัพท์</label>
                                <input
                                    type="tel"
                                    value={editForm.phone}
                                    onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                                    className="w-full rounded-xl border px-4 py-2.5 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
                                    placeholder="08X-XXX-XXXX"
                                />
                            </div>

                            <div className="grid gap-4 sm:grid-cols-2">
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">Team *</label>
                                    <select
                                        value={editForm.team}
                                        onChange={(e) => setEditForm({ ...editForm, team: e.target.value as TeamType })}
                                        className="w-full rounded-xl border px-4 py-2.5 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
                                    >
                                        <option value="">-- เลือก Team --</option>
                                        <option value="sales">🛒 Sales</option>
                                        <option value="marketing">🎯 Marketing</option>
                                        <option value="operations">📦 Operations</option>
                                        <option value="management">👑 Management</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">Role</label>
                                    <input
                                        type="text"
                                        value={editForm.role}
                                        onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
                                        className="w-full rounded-xl border px-4 py-2.5 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
                                        placeholder="เช่น Manager, Staff"
                                    />
                                </div>
                            </div>

                            <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl">
                                <div>
                                    <div className="font-medium text-slate-800">สถานะ Active</div>
                                    <div className="text-sm text-slate-500">อนุญาตให้เข้าใช้งานระบบ</div>
                                </div>
                                <label className="relative inline-flex items-center cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={editForm.isActive}
                                        onChange={(e) => setEditForm({ ...editForm, isActive: e.target.checked })}
                                        className="sr-only peer"
                                    />
                                    <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-100 rounded-full peer peer-checked:after:translate-x-full peer-checked:bg-blue-600 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all"></div>
                                </label>
                            </div>
                        </div>

                        <div className="p-6 border-t flex gap-3">
                            <button
                                onClick={saveUser}
                                disabled={saving}
                                className="flex-1 px-4 py-3 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 transition-all disabled:opacity-50"
                            >
                                {saving ? "กำลังบันทึก..." : "💾 บันทึก"}
                            </button>
                            <button
                                onClick={() => {
                                    setShowModal(false);
                                    setSelectedUser(null);
                                }}
                                className="px-4 py-3 border border-slate-200 text-slate-600 rounded-xl font-medium hover:bg-slate-50 transition-all"
                            >
                                ยกเลิก
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </AppLayout>
    );
}
