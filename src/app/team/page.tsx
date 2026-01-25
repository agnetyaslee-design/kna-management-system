"use client";

import { useEffect, useState } from "react";
import { collection, onSnapshot, orderBy, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/useAuth";
import { usePermissions } from "@/lib/usePermissions";
import { COL } from "@/lib/collections";
import { AppLayout } from "@/components/AppLayout";
import { AccessDenied } from "@/components/AccessDenied";
import {
  addTeamMember,
  updateTeamMember,
  getTeamLabel,
  getTeamColor,
  type TeamMember,
  type TeamType,
} from "@/lib/teamService";

export default function TeamPage() {
  const { user, loading } = useAuth();
  const { can, loading: permLoading } = usePermissions();
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [filterTeam, setFilterTeam] = useState<TeamType | "all">("all");

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    team: "sales" as TeamType,
    role: "",
  });

  useEffect(() => {
    if (!user) return;

    const unsubTeam = onSnapshot(
      query(collection(db, COL.users), orderBy("name")),
      (snap) => {
        setTeamMembers(snap.docs.map((d) => ({ id: d.id, ...d.data() } as TeamMember)));
      }
    );

    return () => unsubTeam();
  }, [user]);

  const filteredMembers = filterTeam === "all"
    ? teamMembers
    : teamMembers.filter((m) => m.team === filterTeam);

  const salesCount = teamMembers.filter((m) => m.team === "sales").length;
  const marketingCount = teamMembers.filter((m) => m.team === "marketing").length;
  const managementCount = teamMembers.filter((m) => m.team === "management").length;
  const operationsCount = teamMembers.filter((m) => m.team === "operations").length;

  const submitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    try {
      await addTeamMember({
        name: form.name,
        email: form.email,
        phone: form.phone,
        team: form.team,
        role: form.role,
      });
      setForm({ name: "", email: "", phone: "", team: "sales", role: "" });
      setShowForm(false);
      setNotice({ type: "success", text: "เพิ่มพนักงานเรียบร้อย" });
    } catch (e: any) {
      setNotice({ type: "error", text: e?.message || "เพิ่มไม่สำเร็จ" });
    }
  };

  const toggleActive = async (member: TeamMember) => {
    try {
      await updateTeamMember(member.id, { isActive: !member.isActive });
    } catch (e: any) {
      setNotice({ type: "error", text: e?.message || "อัปเดตไม่สำเร็จ" });
    }
  };

  if (loading || permLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-sm text-slate-600">กำลังโหลด...</div>
      </div>
    );
  }

  if (!can("team", "read")) {
    return <AccessDenied message="Access denied" />;
  }

  return (
    <AppLayout>
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">👥 ทีมงาน</h1>
          <p className="text-slate-500">พนักงานทั้งหมด {teamMembers.length} คน</p>
        </div>
        {/* แสดงปุ่มเฉพาะ Operations/Management ที่มีสิทธิ์ team.edit */}
        {can("team", "create") && (
          <button
            onClick={() => setShowForm(!showForm)}
            className="rounded-xl bg-blue-600 px-4 py-2.5 font-medium text-white shadow-lg shadow-blue-200 transition-all hover:bg-blue-700"
          >
            + เพิ่มพนักงาน
          </button>
        )}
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

      {/* Stats */}
      <div className="mb-6 grid gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border bg-white p-4 shadow-sm">
          <div className="text-sm text-slate-500">Sales</div>
          <div className="text-2xl font-bold text-blue-600">{salesCount}</div>
        </div>
        <div className="rounded-2xl border bg-white p-4 shadow-sm">
          <div className="text-sm text-slate-500">Marketing</div>
          <div className="text-2xl font-bold text-purple-600">{marketingCount}</div>
        </div>
        <div className="rounded-2xl border bg-white p-4 shadow-sm">
          <div className="text-sm text-slate-500">Management</div>
          <div className="text-2xl font-bold text-amber-600">{managementCount}</div>
        </div>
        <div className="rounded-2xl border bg-white p-4 shadow-sm">
          <div className="text-sm text-slate-500">Operations</div>
          <div className="text-2xl font-bold text-green-600">{operationsCount}</div>
        </div>
      </div>

      {/* Add Form */}
      {showForm && can("team", "create") && (
        <div className="mb-6 rounded-2xl border bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-lg font-bold text-slate-800">เพิ่มพนักงานใหม่</h2>
          <form onSubmit={submitForm} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="block">
              <span className="text-xs font-medium text-slate-600">ชื่อ-นามสกุล</span>
              <input
                value={form.name}
                onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))}
                className="mt-1 w-full rounded-lg border px-3 py-2"
                placeholder="ชื่อ นามสกุล"
                required
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-600">อีเมล</span>
              <input
                value={form.email}
                onChange={(e) => setForm((s) => ({ ...s, email: e.target.value }))}
                type="email"
                className="mt-1 w-full rounded-lg border px-3 py-2"
                placeholder="email@kna.co.th"
                required
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-600">โทรศัพท์</span>
              <input
                value={form.phone}
                onChange={(e) => setForm((s) => ({ ...s, phone: e.target.value }))}
                className="mt-1 w-full rounded-lg border px-3 py-2"
                placeholder="08X-XXX-XXXX"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-600">ทีม</span>
              <select
                value={form.team}
                onChange={(e) => setForm((s) => ({ ...s, team: e.target.value as TeamType }))}
                className="mt-1 w-full rounded-lg border px-3 py-2"
              >
                <option value="sales">Sales</option>
                <option value="marketing">Marketing</option>
                <option value="management">Management</option>
                <option value="operations">Operations</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-600">ตำแหน่ง</span>
              <input
                value={form.role}
                onChange={(e) => setForm((s) => ({ ...s, role: e.target.value }))}
                className="mt-1 w-full rounded-lg border px-3 py-2"
                placeholder="Sales Representative"
              />
            </label>
            <div className="flex items-end gap-2">
              <button
                type="submit"
                className="flex-1 rounded-xl bg-blue-600 px-4 py-2.5 font-medium text-white shadow-lg shadow-blue-200"
              >
                บันทึก
              </button>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-xl border px-4 py-2.5 font-medium text-slate-600 hover:bg-slate-50"
              >
                ยกเลิก
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Filter */}
      <div className="mb-4 flex flex-wrap gap-2">
        {(["all", "sales", "marketing", "management", "operations"] as const).map((team) => (
          <button
            key={team}
            onClick={() => setFilterTeam(team)}
            className={[
              "rounded-full px-4 py-1.5 text-sm font-medium transition-all",
              filterTeam === team
                ? "bg-blue-600 text-white"
                : "bg-white text-slate-600 border hover:bg-slate-50",
            ].join(" ")}
          >
            {team === "all" ? "ทั้งหมด" : getTeamLabel(team)}
          </button>
        ))}
      </div>

      {/* Team Members Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filteredMembers.map((member) => (
          <div
            key={member.id}
            className={`rounded-2xl border bg-white p-5 shadow-sm transition-all hover:shadow-md ${!member.isActive ? "opacity-60" : ""
              }`}
          >
            <div className="flex items-start gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-xl font-bold text-white">
                {member.name?.charAt(0) || "?"}
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-slate-800 truncate">{member.name || member.displayName}</div>
                <div className="text-sm text-slate-500 truncate">{member.role || "Staff"}</div>
                <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-medium ${getTeamColor(member.team)}`}>
                  {getTeamLabel(member.team)}
                </span>
              </div>
            </div>
            <div className="mt-4 space-y-1 text-sm">
              <div className="flex items-center gap-2 text-slate-600">
                <span>📧</span>
                <span className="truncate">{member.email}</span>
              </div>
              {member.phone && (
                <div className="flex items-center gap-2 text-slate-600">
                  <span>📱</span>
                  <span>{member.phone}</span>
                </div>
              )}
            </div>
            <div className="mt-4 flex items-center justify-between">
              <span className={`text-xs font-medium ${member.isActive ? "text-green-600" : "text-slate-400"}`}>
                {member.isActive ? "✓ Active" : "Inactive"}
              </span>
              {/* แสดงปุ่มปิดใช้งานเฉพาะ Operations เท่านั้น */}
              {can("team", "update") ? (
                <button
                  onClick={() => toggleActive(member)}
                  className="text-xs text-slate-500 hover:text-slate-700"
                >
                  {member.isActive ? "ปิดใช้งาน" : "เปิดใช้งาน"}
                </button>
              ) : (
                <span className="text-xs text-slate-400">ไม่มีสิทธิ์</span>
              )}
            </div>
          </div>
        ))}
      </div>

      {filteredMembers.length === 0 && (
        <div className="rounded-2xl border bg-white p-12 text-center">
          <div className="text-4xl mb-4">👥</div>
          <div className="text-slate-500">ยังไม่มีพนักงานในทีมนี้</div>
        </div>
      )}
    </AppLayout>
  );
}

