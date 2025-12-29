"use client";

import React, { useEffect, useState } from 'react';
import { db } from "@/lib/firebase";
import { collection, onSnapshot, query, where, orderBy } from 'firebase/firestore';
import { COL } from "@/lib/collections";
import { useAuth } from "@/lib/useAuth";
import { usePermissions } from "@/lib/usePermissions";
import { AccessDenied } from "@/components/AccessDenied";
import {
    type StudioTask, type StudioReview,
    getStatusLabel, getPriorityColor, getPriorityLabel,
    updateTask, createReview, updateReview
} from "@/lib/studioService";
import Link from "next/link";
import {
    ArrowLeft, Eye, CheckCircle, XCircle, Clock, User, Calendar,
    MessageSquare, Filter, Search, ChevronRight, AlertTriangle,
    ThumbsUp, ThumbsDown, RotateCcw, FileText
} from 'lucide-react';

export default function ReviewCenterPage() {
    const { user, loading: authLoading } = useAuth();
    const { hasPermission, loading: permLoading } = usePermissions();

    const [tasks, setTasks] = useState<StudioTask[]>([]);
    const [reviews, setReviews] = useState<StudioReview[]>([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending');
    const [selectedTask, setSelectedTask] = useState<StudioTask | null>(null);
    const [feedback, setFeedback] = useState('');

    // Fetch tasks in review status
    useEffect(() => {
        if (!user) return;

        const q = query(
            collection(db, COL.studioTasks),
            where("status", "==", "review"),
            orderBy("createdAt", "desc")
        );

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as StudioTask));
            setTasks(data);
            setLoading(false);
        });

        return () => unsubscribe();
    }, [user]);

    // Fetch reviews
    useEffect(() => {
        if (!user) return;

        const q = query(
            collection(db, COL.studioReviews),
            orderBy("createdAt", "desc")
        );

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as StudioReview));
            setReviews(data);
        });

        return () => unsubscribe();
    }, [user]);

    // Handle approve
    const handleApprove = async (task: StudioTask) => {
        if (!user) return;
        try {
            await updateTask(task.id, { status: 'completed' });
            await createReview({
                taskId: task.id,
                taskTitle: task.title,
                projectId: task.projectId,
                reviewerId: user.uid,
                reviewerName: user.displayName || user.email || "Unknown",
            });
            // Update the review status
            const existingReview = reviews.find(r => r.taskId === task.id && r.status === 'pending');
            if (existingReview) {
                await updateReview(existingReview.id, { status: 'approved', feedback });
            }
            setSelectedTask(null);
            setFeedback('');
        } catch (error) {
            console.error("Error approving:", error);
        }
    };

    // Handle reject
    const handleReject = async (task: StudioTask) => {
        if (!user || !feedback.trim()) {
            alert('กรุณาระบุเหตุผลที่ต้องแก้ไข');
            return;
        }
        try {
            await updateTask(task.id, { status: 'in_progress' });
            const existingReview = reviews.find(r => r.taskId === task.id && r.status === 'pending');
            if (existingReview) {
                await updateReview(existingReview.id, { status: 'rejected', feedback });
            }
            setSelectedTask(null);
            setFeedback('');
        } catch (error) {
            console.error("Error rejecting:", error);
        }
    };

    // Filter tasks
    const filteredTasks = tasks;
    const pendingCount = tasks.length;
    const approvedCount = reviews.filter(r => r.status === 'approved').length;
    const rejectedCount = reviews.filter(r => r.status === 'rejected').length;

    // Permission check
    if (!permLoading && !hasPermission("marketing.view")) {
        return <AccessDenied message="คุณไม่มีสิทธิ์เข้าถึง Creative Studio" />;
    }

    if (authLoading || permLoading || loading) {
        return (
            <div className="h-screen w-full bg-slate-950 flex items-center justify-center">
                <div className="text-white text-center">
                    <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                    <p>Loading Review Center...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="h-screen w-full bg-gradient-to-br from-slate-950 via-slate-900 to-amber-950/30 flex flex-col overflow-hidden">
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
                                <Eye className="text-amber-400" size={20} />
                                Review Center
                            </h1>
                            <p className="text-xs text-slate-400">ตรวจสอบและอนุมัติงาน</p>
                        </div>
                    </div>
                </div>
            </header>

            {/* Stats */}
            <div className="flex-shrink-0 px-4 py-3 border-b border-white/5 bg-black/20">
                <div className="flex gap-4">
                    <button
                        onClick={() => setFilter('pending')}
                        className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${filter === 'pending' ? 'bg-amber-600 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                            }`}
                    >
                        <Clock size={14} />
                        รอตรวจ ({pendingCount})
                    </button>
                    <button
                        onClick={() => setFilter('approved')}
                        className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${filter === 'approved' ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                            }`}
                    >
                        <CheckCircle size={14} />
                        อนุมัติแล้ว ({approvedCount})
                    </button>
                    <button
                        onClick={() => setFilter('rejected')}
                        className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${filter === 'rejected' ? 'bg-red-600 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                            }`}
                    >
                        <XCircle size={14} />
                        ส่งกลับแก้ไข ({rejectedCount})
                    </button>
                </div>
            </div>

            {/* Content */}
            <div className="flex-1 flex overflow-hidden">
                {/* Task List */}
                <div className="w-1/2 border-r border-white/10 overflow-y-auto p-4">
                    <div className="space-y-3">
                        {filteredTasks.map(task => (
                            <div
                                key={task.id}
                                onClick={() => setSelectedTask(task)}
                                className={`bg-slate-800/50 rounded-xl p-4 border cursor-pointer transition-all ${selectedTask?.id === task.id
                                        ? 'border-amber-500/50 bg-slate-800'
                                        : 'border-white/10 hover:border-white/20'
                                    }`}
                            >
                                {/* Priority & Project */}
                                <div className="flex items-center justify-between mb-2">
                                    <div className="flex items-center gap-2">
                                        <div
                                            className="w-2 h-2 rounded-full"
                                            style={{ backgroundColor: getPriorityColor(task.priority) }}
                                        />
                                        <span className="text-xs text-slate-400">{task.projectTitle}</span>
                                    </div>
                                    <span
                                        className="text-xs px-2 py-0.5 rounded-full"
                                        style={{
                                            backgroundColor: `${getPriorityColor(task.priority)}20`,
                                            color: getPriorityColor(task.priority)
                                        }}
                                    >
                                        {getPriorityLabel(task.priority)}
                                    </span>
                                </div>

                                {/* Title */}
                                <h3 className="text-white font-medium mb-2">{task.title}</h3>

                                {/* Meta */}
                                <div className="flex items-center gap-4 text-xs text-slate-400">
                                    <div className="flex items-center gap-1">
                                        <User size={12} />
                                        {task.assigneeName}
                                    </div>
                                    {task.dueDate && (
                                        <div className="flex items-center gap-1">
                                            <Calendar size={12} />
                                            {new Date(task.dueDate.seconds * 1000).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })}
                                        </div>
                                    )}
                                </div>
                            </div>
                        ))}

                        {filteredTasks.length === 0 && (
                            <div className="text-center py-12">
                                <CheckCircle size={48} className="mx-auto text-slate-600 mb-4" />
                                <p className="text-slate-400">ไม่มีงานรอตรวจ</p>
                            </div>
                        )}
                    </div>
                </div>

                {/* Review Panel */}
                <div className="w-1/2 flex flex-col bg-black/20">
                    {selectedTask ? (
                        <>
                            {/* Task Preview */}
                            <div className="flex-1 overflow-y-auto p-6">
                                <h2 className="text-xl font-bold text-white mb-4">{selectedTask.title}</h2>

                                {/* Preview Area */}
                                <div className="aspect-video bg-slate-800/50 rounded-xl mb-6 flex items-center justify-center">
                                    <div className="text-slate-500 text-center">
                                        <FileText size={48} className="mx-auto mb-2 opacity-50" />
                                        <p>Preview Area</p>
                                        <Link href={`/design/tasks/${selectedTask.id}`}>
                                            <button className="mt-2 text-indigo-400 text-sm hover:underline">
                                                ดูรายละเอียดเต็ม →
                                            </button>
                                        </Link>
                                    </div>
                                </div>

                                {/* Description */}
                                <div className="mb-6">
                                    <h3 className="text-sm text-slate-400 mb-2">Description</h3>
                                    <p className="text-white">{selectedTask.description || 'No description'}</p>
                                </div>

                                {/* Checklist */}
                                <div className="mb-6">
                                    <h3 className="text-sm text-slate-400 mb-2">Review Checklist</h3>
                                    <div className="space-y-2">
                                        {[
                                            'ตรวจสอบความถูกต้องของข้อมูล',
                                            'ตรวจสอบคุณภาพของงาน',
                                            'ตรวจสอบความสอดคล้องกับ Brand',
                                            'ไม่มีความผิดพลาดด้านการสะกด',
                                        ].map((item, i) => (
                                            <label key={i} className="flex items-center gap-3 p-3 bg-slate-800/50 rounded-lg cursor-pointer">
                                                <input type="checkbox" className="w-4 h-4 accent-indigo-500" />
                                                <span className="text-white text-sm">{item}</span>
                                            </label>
                                        ))}
                                    </div>
                                </div>

                                {/* Feedback */}
                                <div>
                                    <h3 className="text-sm text-slate-400 mb-2">Feedback / Comment</h3>
                                    <textarea
                                        value={feedback}
                                        onChange={(e) => setFeedback(e.target.value)}
                                        placeholder="เพิ่มความคิดเห็น หรือจุดที่ต้องแก้ไข..."
                                        rows={4}
                                        className="w-full px-4 py-3 bg-slate-800 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none resize-none"
                                    />
                                </div>
                            </div>

                            {/* Action Buttons */}
                            <div className="flex-shrink-0 p-4 border-t border-white/10 flex gap-3">
                                <button
                                    onClick={() => handleReject(selectedTask)}
                                    className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-red-600/20 border border-red-500/50 text-red-400 rounded-xl hover:bg-red-600/30 transition-all"
                                >
                                    <RotateCcw size={18} />
                                    ส่งกลับแก้ไข
                                </button>
                                <button
                                    onClick={() => handleApprove(selectedTask)}
                                    className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-emerald-600 text-white rounded-xl hover:bg-emerald-500 transition-all"
                                >
                                    <ThumbsUp size={18} />
                                    อนุมัติ
                                </button>
                            </div>
                        </>
                    ) : (
                        <div className="flex-1 flex items-center justify-center text-slate-500">
                            <div className="text-center">
                                <Eye size={48} className="mx-auto mb-4 opacity-50" />
                                <p>เลือกงานเพื่อตรวจสอบ</p>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
