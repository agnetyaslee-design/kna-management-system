"use client";

import React, { useEffect, useState } from 'react';
import { db } from "@/lib/firebase";
import { collection, onSnapshot, query, orderBy, where } from 'firebase/firestore';
import { COL } from "@/lib/collections";
import { useAuth } from "@/lib/useAuth";
import { usePermissions } from "@/lib/usePermissions";
import { AccessDenied } from "@/components/AccessDenied";
import { type StudioProject, type StudioTask } from "@/lib/studioService";
import Link from "next/link";
import {
    ArrowLeft, BarChart3, TrendingUp, TrendingDown, Users,
    Clock, CheckCircle, AlertTriangle, Target, Award,
    Calendar, ArrowUpRight, ArrowDownRight
} from 'lucide-react';

export default function PerformanceDashboardPage() {
    const { user, loading: authLoading } = useAuth();
    const { hasPermission, loading: permLoading } = usePermissions();

    const [projects, setProjects] = useState<StudioProject[]>([]);
    const [tasks, setTasks] = useState<StudioTask[]>([]);
    const [loading, setLoading] = useState(true);

    // Fetch data
    useEffect(() => {
        if (!user) return;

        const unsubProjects = onSnapshot(
            query(collection(db, COL.studioProjects), orderBy("createdAt", "desc")),
            (snapshot) => {
                setProjects(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as StudioProject)));
            }
        );

        const unsubTasks = onSnapshot(
            query(collection(db, COL.studioTasks), orderBy("createdAt", "desc")),
            (snapshot) => {
                setTasks(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as StudioTask)));
                setLoading(false);
            }
        );

        return () => {
            unsubProjects();
            unsubTasks();
        };
    }, [user]);

    // Calculate stats
    const completedTasks = tasks.filter(t => t.status === 'completed').length;
    const inProgressTasks = tasks.filter(t => t.status === 'in_progress').length;
    const reviewTasks = tasks.filter(t => t.status === 'review').length;
    const ideaTasks = tasks.filter(t => t.status === 'idea').length;
    const completionRate = tasks.length > 0 ? Math.round((completedTasks / tasks.length) * 100) : 0;

    // Group tasks by assignee
    const tasksByAssignee = tasks.reduce((acc, task) => {
        acc[task.assigneeName] = acc[task.assigneeName] || { total: 0, completed: 0 };
        acc[task.assigneeName].total++;
        if (task.status === 'completed') acc[task.assigneeName].completed++;
        return acc;
    }, {} as Record<string, { total: number; completed: number }>);

    // Top performers
    const topPerformers = Object.entries(tasksByAssignee)
        .map(([name, stats]) => ({ name, ...stats, rate: stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0 }))
        .sort((a, b) => b.completed - a.completed)
        .slice(0, 5);

    // Permission check
    if (!permLoading && !hasPermission("marketing.view")) {
        return <AccessDenied message="คุณไม่มีสิทธิ์เข้าถึง Creative Studio" />;
    }

    if (authLoading || permLoading || loading) {
        return (
            <div className="h-screen w-full bg-slate-950 flex items-center justify-center">
                <div className="text-white text-center">
                    <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                    <p>Loading Performance Data...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="h-screen w-full bg-gradient-to-br from-slate-950 via-slate-900 to-yellow-950/20 flex flex-col overflow-hidden">
            {/* Header */}
            <header className="flex-shrink-0 border-b border-white/10 bg-black/30 backdrop-blur-xl px-4 py-3">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <Link href="/design">
                            <button className="p-2 hover:bg-white/10 rounded-lg text-white/70 hover:text-white transition-all">
                                <ArrowLeft size={20} />
                            </button>
                        </Link>
                        <div>
                            <h1 className="text-lg font-bold text-white flex items-center gap-2">
                                <BarChart3 className="text-yellow-400" size={20} />
                                Performance Dashboard
                            </h1>
                            <p className="text-xs text-slate-400">ข้อมูลประสิทธิภาพและสถิติทีม</p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <select className="px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm">
                            <option>This Week</option>
                            <option>This Month</option>
                            <option>Last 30 Days</option>
                            <option>All Time</option>
                        </select>
                    </div>
                </div>
            </header>

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-6">
                {/* Quick Stats */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                    <StatCard
                        title="Total Projects"
                        value={projects.length}
                        icon={Target}
                        color="indigo"
                        trend={+12}
                    />
                    <StatCard
                        title="Tasks Completed"
                        value={completedTasks}
                        icon={CheckCircle}
                        color="emerald"
                        trend={+8}
                    />
                    <StatCard
                        title="In Progress"
                        value={inProgressTasks}
                        icon={Clock}
                        color="blue"
                        trend={-2}
                    />
                    <StatCard
                        title="Awaiting Review"
                        value={reviewTasks}
                        icon={AlertTriangle}
                        color="amber"
                        trend={+3}
                    />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Completion Rate */}
                    <div className="lg:col-span-1">
                        <div className="bg-slate-800/50 rounded-2xl p-6 border border-white/10 h-full">
                            <h3 className="text-white font-medium mb-6">Completion Rate</h3>
                            <div className="flex items-center justify-center">
                                <div className="relative w-40 h-40">
                                    <svg className="w-full h-full transform -rotate-90">
                                        <circle
                                            cx="80"
                                            cy="80"
                                            r="70"
                                            fill="none"
                                            stroke="#1e293b"
                                            strokeWidth="12"
                                        />
                                        <circle
                                            cx="80"
                                            cy="80"
                                            r="70"
                                            fill="none"
                                            stroke="#10b981"
                                            strokeWidth="12"
                                            strokeLinecap="round"
                                            strokeDasharray={`${completionRate * 4.4} 440`}
                                        />
                                    </svg>
                                    <div className="absolute inset-0 flex items-center justify-center">
                                        <div className="text-center">
                                            <div className="text-3xl font-bold text-white">{completionRate}%</div>
                                            <div className="text-xs text-slate-400">Completed</div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4 mt-6">
                                <div className="text-center">
                                    <div className="text-2xl font-bold text-emerald-400">{completedTasks}</div>
                                    <div className="text-xs text-slate-400">Done</div>
                                </div>
                                <div className="text-center">
                                    <div className="text-2xl font-bold text-slate-400">{tasks.length - completedTasks}</div>
                                    <div className="text-xs text-slate-400">Remaining</div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Task Distribution */}
                    <div className="lg:col-span-1">
                        <div className="bg-slate-800/50 rounded-2xl p-6 border border-white/10 h-full">
                            <h3 className="text-white font-medium mb-6">Task Distribution</h3>
                            <div className="space-y-4">
                                {[
                                    { label: 'Ideas', count: ideaTasks, color: 'bg-slate-500', percent: tasks.length > 0 ? (ideaTasks / tasks.length) * 100 : 0 },
                                    { label: 'In Progress', count: inProgressTasks, color: 'bg-blue-500', percent: tasks.length > 0 ? (inProgressTasks / tasks.length) * 100 : 0 },
                                    { label: 'Review', count: reviewTasks, color: 'bg-amber-500', percent: tasks.length > 0 ? (reviewTasks / tasks.length) * 100 : 0 },
                                    { label: 'Completed', count: completedTasks, color: 'bg-emerald-500', percent: tasks.length > 0 ? (completedTasks / tasks.length) * 100 : 0 },
                                ].map(item => (
                                    <div key={item.label}>
                                        <div className="flex items-center justify-between mb-1">
                                            <span className="text-sm text-slate-300">{item.label}</span>
                                            <span className="text-sm text-slate-400">{item.count}</span>
                                        </div>
                                        <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
                                            <div
                                                className={`h-full ${item.color} transition-all duration-500`}
                                                style={{ width: `${item.percent}%` }}
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Top Performers */}
                    <div className="lg:col-span-1">
                        <div className="bg-slate-800/50 rounded-2xl p-6 border border-white/10 h-full">
                            <h3 className="text-white font-medium mb-6 flex items-center gap-2">
                                <Award className="text-yellow-400" size={18} />
                                Top Performers
                            </h3>
                            <div className="space-y-3">
                                {topPerformers.length > 0 ? topPerformers.map((person, i) => (
                                    <div key={person.name} className="flex items-center gap-3 p-3 bg-slate-900/50 rounded-xl">
                                        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${i === 0 ? 'bg-yellow-500 text-yellow-900' :
                                                i === 1 ? 'bg-slate-400 text-slate-900' :
                                                    i === 2 ? 'bg-amber-600 text-amber-900' :
                                                        'bg-slate-700 text-white'
                                            }`}>
                                            {i + 1}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="text-white text-sm font-medium truncate">{person.name}</div>
                                            <div className="text-xs text-slate-400">{person.completed} completed</div>
                                        </div>
                                        <div className="text-right">
                                            <div className="text-emerald-400 font-medium">{person.rate}%</div>
                                        </div>
                                    </div>
                                )) : (
                                    <div className="text-center text-slate-500 py-4">No data yet</div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Projects Overview */}
                <div className="mt-6">
                    <div className="bg-slate-800/50 rounded-2xl p-6 border border-white/10">
                        <h3 className="text-white font-medium mb-6">Projects Overview</h3>
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead>
                                    <tr className="text-left text-slate-400 text-sm">
                                        <th className="pb-4">Project</th>
                                        <th className="pb-4">Status</th>
                                        <th className="pb-4">Priority</th>
                                        <th className="pb-4">Tasks</th>
                                        <th className="pb-4">Progress</th>
                                    </tr>
                                </thead>
                                <tbody className="text-white">
                                    {projects.slice(0, 5).map(project => {
                                        const projectTasks = tasks.filter(t => t.projectId === project.id);
                                        const projectCompleted = projectTasks.filter(t => t.status === 'completed').length;
                                        const progress = projectTasks.length > 0 ? Math.round((projectCompleted / projectTasks.length) * 100) : 0;

                                        return (
                                            <tr key={project.id} className="border-t border-white/5">
                                                <td className="py-4">
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-3 h-3 rounded-full" style={{ backgroundColor: project.color }} />
                                                        <span className="font-medium">{project.title}</span>
                                                    </div>
                                                </td>
                                                <td className="py-4">
                                                    <span className="px-2 py-1 rounded-full text-xs bg-white/10">{project.status}</span>
                                                </td>
                                                <td className="py-4">
                                                    <span className={`px-2 py-1 rounded-full text-xs ${project.priority === 'urgent' ? 'bg-red-500/20 text-red-400' :
                                                            project.priority === 'high' ? 'bg-amber-500/20 text-amber-400' :
                                                                'bg-slate-500/20 text-slate-400'
                                                        }`}>
                                                        {project.priority}
                                                    </span>
                                                </td>
                                                <td className="py-4 text-slate-400">
                                                    {projectCompleted}/{projectTasks.length}
                                                </td>
                                                <td className="py-4">
                                                    <div className="flex items-center gap-3">
                                                        <div className="flex-1 h-2 bg-slate-700 rounded-full overflow-hidden">
                                                            <div
                                                                className="h-full bg-emerald-500"
                                                                style={{ width: `${progress}%` }}
                                                            />
                                                        </div>
                                                        <span className="text-sm text-slate-400 w-10">{progress}%</span>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

function StatCard({ title, value, icon: Icon, color, trend }: {
    title: string;
    value: number;
    icon: any;
    color: string;
    trend: number;
}) {
    const colorClasses: Record<string, string> = {
        indigo: 'text-indigo-400 bg-indigo-500/20',
        emerald: 'text-emerald-400 bg-emerald-500/20',
        blue: 'text-blue-400 bg-blue-500/20',
        amber: 'text-amber-400 bg-amber-500/20',
    };

    return (
        <div className="bg-slate-800/50 rounded-2xl p-5 border border-white/10">
            <div className="flex items-center justify-between mb-3">
                <div className={`p-2 rounded-lg ${colorClasses[color]}`}>
                    <Icon size={20} />
                </div>
                <div className={`flex items-center gap-1 text-xs ${trend >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                    {trend >= 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
                    {Math.abs(trend)}%
                </div>
            </div>
            <div className="text-2xl font-bold text-white">{value}</div>
            <div className="text-sm text-slate-400">{title}</div>
        </div>
    );
}
