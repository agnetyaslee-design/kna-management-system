"use client";

import React, { useState } from 'react';
import { useAuth } from "@/lib/useAuth";
import { usePermissions } from "@/lib/usePermissions";
import { AccessDenied } from "@/components/AccessDenied";
import Link from "next/link";
import {
    ArrowLeft, Settings as SettingsIcon, Users, Workflow,
    Palette, Shield, Bell, Sliders, ChevronRight, Check
} from 'lucide-react';

type SettingsTab = 'workflow' | 'roles' | 'brand' | 'notifications';

export default function StudioSettingsPage() {
    const { user, loading: authLoading } = useAuth();
    const { hasPermission, loading: permLoading } = usePermissions();
    const [activeTab, setActiveTab] = useState<SettingsTab>('workflow');

    // Permission check
    if (!permLoading && !hasPermission("marketing.edit")) {
        return <AccessDenied message="คุณไม่มีสิทธิ์เข้าถึงการตั้งค่า Creative Studio" />;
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

    const tabs = [
        { id: 'workflow' as SettingsTab, label: 'Workflow', icon: Workflow, desc: 'ตั้งค่าขั้นตอนการทำงาน' },
        { id: 'roles' as SettingsTab, label: 'Roles & Permissions', icon: Shield, desc: 'จัดการสิทธิ์ผู้ใช้' },
        { id: 'brand' as SettingsTab, label: 'Brand Guidelines', icon: Palette, desc: 'คู่มือแบรนด์' },
        { id: 'notifications' as SettingsTab, label: 'Notifications', icon: Bell, desc: 'การแจ้งเตือน' },
    ];

    return (
        <div className="h-screen w-full bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 flex flex-col overflow-hidden">
            {/* Header */}
            <header className="flex-shrink-0 border-b border-white/10 bg-black/30 backdrop-blur-xl px-4 py-3">
                <div className="flex items-center gap-4">
                    <Link href="/design">
                        <button className="p-2 hover:bg-white/10 rounded-lg text-white/70 hover:text-white transition-all">
                            <ArrowLeft size={20} />
                        </button>
                    </Link>
                    <div>
                        <h1 className="text-lg font-bold text-white flex items-center gap-2">
                            <SettingsIcon className="text-slate-400" size={20} />
                            Studio Settings
                        </h1>
                        <p className="text-xs text-slate-400">ตั้งค่าและกำหนดระบบ Creative Studio</p>
                    </div>
                </div>
            </header>

            {/* Content */}
            <div className="flex-1 flex overflow-hidden">
                {/* Sidebar */}
                <div className="w-72 border-r border-white/10 bg-black/20 p-4">
                    <nav className="space-y-1">
                        {tabs.map(tab => (
                            <button
                                key={tab.id}
                                onClick={() => setActiveTab(tab.id)}
                                className={`w-full flex items-center gap-3 p-3 rounded-xl text-left transition-all ${activeTab === tab.id
                                        ? 'bg-indigo-600 text-white'
                                        : 'text-slate-400 hover:bg-white/5 hover:text-white'
                                    }`}
                            >
                                <tab.icon size={18} />
                                <div>
                                    <div className="font-medium text-sm">{tab.label}</div>
                                    <div className="text-xs opacity-70">{tab.desc}</div>
                                </div>
                            </button>
                        ))}
                    </nav>
                </div>

                {/* Main Content */}
                <div className="flex-1 overflow-y-auto p-6">
                    {activeTab === 'workflow' && (
                        <div className="max-w-2xl">
                            <h2 className="text-xl font-bold text-white mb-6">Workflow Configuration</h2>

                            <div className="space-y-6">
                                {/* Task Statuses */}
                                <div className="bg-slate-800/50 rounded-xl p-6 border border-white/10">
                                    <h3 className="text-white font-medium mb-4">Task Statuses</h3>
                                    <div className="space-y-3">
                                        {[
                                            { name: 'Ideas', color: '#94a3b8', enabled: true },
                                            { name: 'In Progress', color: '#3b82f6', enabled: true },
                                            { name: 'Review', color: '#f59e0b', enabled: true },
                                            { name: 'Completed', color: '#10b981', enabled: true },
                                        ].map(status => (
                                            <div key={status.name} className="flex items-center justify-between p-3 bg-slate-900/50 rounded-lg">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: status.color }} />
                                                    <span className="text-white">{status.name}</span>
                                                </div>
                                                <label className="relative inline-flex items-center cursor-pointer">
                                                    <input type="checkbox" defaultChecked={status.enabled} className="sr-only peer" />
                                                    <div className="w-11 h-6 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:bg-indigo-600 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all" />
                                                </label>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* Review Settings */}
                                <div className="bg-slate-800/50 rounded-xl p-6 border border-white/10">
                                    <h3 className="text-white font-medium mb-4">Review Settings</h3>
                                    <div className="space-y-4">
                                        <label className="flex items-center justify-between">
                                            <span className="text-slate-300">Require review before completion</span>
                                            <input type="checkbox" defaultChecked className="w-4 h-4 accent-indigo-500" />
                                        </label>
                                        <label className="flex items-center justify-between">
                                            <span className="text-slate-300">Auto-assign reviewer</span>
                                            <input type="checkbox" className="w-4 h-4 accent-indigo-500" />
                                        </label>
                                        <label className="flex items-center justify-between">
                                            <span className="text-slate-300">Require feedback on rejection</span>
                                            <input type="checkbox" defaultChecked className="w-4 h-4 accent-indigo-500" />
                                        </label>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {activeTab === 'roles' && (
                        <div className="max-w-2xl">
                            <h2 className="text-xl font-bold text-white mb-6">Roles & Permissions</h2>

                            <div className="space-y-4">
                                {[
                                    { role: 'Admin', desc: 'Full access to all features', permissions: ['all'] },
                                    { role: 'Manager', desc: 'Manage projects and review', permissions: ['create', 'edit', 'review'] },
                                    { role: 'Designer', desc: 'Create and edit tasks', permissions: ['create', 'edit'] },
                                    { role: 'Viewer', desc: 'View only access', permissions: ['view'] },
                                ].map(item => (
                                    <div key={item.role} className="bg-slate-800/50 rounded-xl p-4 border border-white/10">
                                        <div className="flex items-center justify-between mb-2">
                                            <div>
                                                <h4 className="text-white font-medium">{item.role}</h4>
                                                <p className="text-sm text-slate-400">{item.desc}</p>
                                            </div>
                                            <button className="text-indigo-400 text-sm hover:underline">Edit</button>
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            {item.permissions.map(p => (
                                                <span key={p} className="px-2 py-1 rounded-full bg-indigo-500/20 text-indigo-300 text-xs">
                                                    {p}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {activeTab === 'brand' && (
                        <div className="max-w-2xl">
                            <h2 className="text-xl font-bold text-white mb-6">Brand Guidelines</h2>

                            <div className="space-y-6">
                                {/* Colors */}
                                <div className="bg-slate-800/50 rounded-xl p-6 border border-white/10">
                                    <h3 className="text-white font-medium mb-4">Brand Colors</h3>
                                    <div className="grid grid-cols-4 gap-4">
                                        {[
                                            { name: 'Primary', color: '#6366f1' },
                                            { name: 'Secondary', color: '#ec4899' },
                                            { name: 'Accent', color: '#06b6d4' },
                                            { name: 'Success', color: '#10b981' },
                                        ].map(c => (
                                            <div key={c.name} className="text-center">
                                                <div
                                                    className="w-full aspect-square rounded-xl mb-2 cursor-pointer hover:scale-105 transition-transform"
                                                    style={{ backgroundColor: c.color }}
                                                />
                                                <div className="text-sm text-slate-300">{c.name}</div>
                                                <div className="text-xs text-slate-500">{c.color}</div>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* Fonts */}
                                <div className="bg-slate-800/50 rounded-xl p-6 border border-white/10">
                                    <h3 className="text-white font-medium mb-4">Typography</h3>
                                    <div className="space-y-3">
                                        <div className="flex items-center justify-between p-3 bg-slate-900/50 rounded-lg">
                                            <span className="text-white">Heading Font</span>
                                            <span className="text-slate-400">Inter Bold</span>
                                        </div>
                                        <div className="flex items-center justify-between p-3 bg-slate-900/50 rounded-lg">
                                            <span className="text-white">Body Font</span>
                                            <span className="text-slate-400">Inter Regular</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {activeTab === 'notifications' && (
                        <div className="max-w-2xl">
                            <h2 className="text-xl font-bold text-white mb-6">Notification Settings</h2>

                            <div className="bg-slate-800/50 rounded-xl p-6 border border-white/10">
                                <div className="space-y-4">
                                    {[
                                        { label: 'New task assigned', desc: 'เมื่อมีงานใหม่มอบหมายให้คุณ' },
                                        { label: 'Task status changed', desc: 'เมื่อสถานะงานเปลี่ยนแปลง' },
                                        { label: 'New comment', desc: 'เมื่อมีความคิดเห็นใหม่ในงานของคุณ' },
                                        { label: 'Review requested', desc: 'เมื่อมีงานรอการตรวจสอบ' },
                                        { label: 'Task approved/rejected', desc: 'เมื่องานได้รับการอนุมัติหรือปฏิเสธ' },
                                    ].map(item => (
                                        <div key={item.label} className="flex items-center justify-between p-3 bg-slate-900/50 rounded-lg">
                                            <div>
                                                <div className="text-white">{item.label}</div>
                                                <div className="text-sm text-slate-500">{item.desc}</div>
                                            </div>
                                            <label className="relative inline-flex items-center cursor-pointer">
                                                <input type="checkbox" defaultChecked className="sr-only peer" />
                                                <div className="w-11 h-6 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:bg-indigo-600 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all" />
                                            </label>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
