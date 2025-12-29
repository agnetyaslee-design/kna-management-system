"use client";

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { db } from "@/lib/firebase";
import { doc, onSnapshot, collection, query, where, orderBy } from 'firebase/firestore';
import { COL } from "@/lib/collections";
import { useAuth } from "@/lib/useAuth";
import { usePermissions } from "@/lib/usePermissions";
import { AccessDenied } from "@/components/AccessDenied";
import {
    type StudioTask, type StudioComment, type StudioAsset,
    getStatusColor, getStatusLabel, getPriorityColor, getPriorityLabel,
    updateTask, addComment
} from "@/lib/studioService";
import Link from "next/link";
import {
    ArrowLeft, Send, MessageCircle, Paperclip, Clock, User, Calendar,
    Tag, CheckCircle, Circle, AlertTriangle, Zap, MoreHorizontal,
    History, Image as ImageIcon, Video, FileText, ChevronRight
} from 'lucide-react';

export default function TaskDetailPage() {
    const params = useParams();
    const taskId = params.id as string;
    const { user, loading: authLoading } = useAuth();
    const { hasPermission, loading: permLoading } = usePermissions();

    const [task, setTask] = useState<StudioTask | null>(null);
    const [comments, setComments] = useState<StudioComment[]>([]);
    const [assets, setAssets] = useState<StudioAsset[]>([]);
    const [loading, setLoading] = useState(true);
    const [newComment, setNewComment] = useState('');
    const [activeTab, setActiveTab] = useState<'comments' | 'assets' | 'history'>('comments');

    // Fetch task
    useEffect(() => {
        if (!taskId) return;

        const unsubscribe = onSnapshot(doc(db, COL.studioTasks, taskId), (snapshot) => {
            if (snapshot.exists()) {
                setTask({ id: snapshot.id, ...snapshot.data() } as StudioTask);
            }
            setLoading(false);
        });

        return () => unsubscribe();
    }, [taskId]);

    // Fetch comments
    useEffect(() => {
        if (!taskId) return;

        const q = query(
            collection(db, COL.studioComments),
            where("taskId", "==", taskId),
            orderBy("createdAt", "desc")
        );

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as StudioComment));
            setComments(data);
        });

        return () => unsubscribe();
    }, [taskId]);

    // Fetch assets
    useEffect(() => {
        if (!taskId) return;

        const q = query(
            collection(db, COL.studioAssets),
            where("taskId", "==", taskId),
            orderBy("createdAt", "desc")
        );

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as StudioAsset));
            setAssets(data);
        });

        return () => unsubscribe();
    }, [taskId]);

    // Handle add comment
    const handleAddComment = async () => {
        if (!user || !task || !newComment.trim()) return;
        try {
            await addComment({
                taskId: task.id,
                userId: user.uid,
                userName: user.displayName || user.email || "Unknown",
                content: newComment.trim(),
            });
            setNewComment('');
        } catch (error) {
            console.error("Error adding comment:", error);
        }
    };

    // Handle status change
    const handleStatusChange = async (newStatus: StudioTask['status']) => {
        if (!task) return;
        try {
            await updateTask(task.id, { status: newStatus });
        } catch (error) {
            console.error("Error updating status:", error);
        }
    };

    // Permission check
    if (!permLoading && !hasPermission("marketing.view")) {
        return <AccessDenied message="คุณไม่มีสิทธิ์เข้าถึง Creative Studio" />;
    }

    if (authLoading || permLoading || loading) {
        return (
            <div className="h-screen w-full bg-slate-950 flex items-center justify-center">
                <div className="text-white text-center">
                    <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                    <p>Loading Task...</p>
                </div>
            </div>
        );
    }

    if (!task) {
        return (
            <div className="h-screen w-full bg-slate-950 flex items-center justify-center">
                <div className="text-center">
                    <p className="text-white text-xl mb-4">Task not found</p>
                    <Link href="/design/projects">
                        <button className="px-4 py-2 bg-indigo-600 text-white rounded-lg">
                            Back to Projects
                        </button>
                    </Link>
                </div>
            </div>
        );
    }

    const statusConfig: Record<string, { icon: any; color: string }> = {
        idea: { icon: Circle, color: 'text-slate-400' },
        in_progress: { icon: Zap, color: 'text-blue-400' },
        review: { icon: AlertTriangle, color: 'text-amber-400' },
        completed: { icon: CheckCircle, color: 'text-emerald-400' },
    };

    const StatusIcon = statusConfig[task.status]?.icon || Circle;

    return (
        <div className="h-screen w-full bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 flex flex-col overflow-hidden">
            {/* Header */}
            <header className="flex-shrink-0 border-b border-white/10 bg-black/30 backdrop-blur-xl px-4 py-3">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <Link href="/design/projects">
                            <button className="p-2 hover:bg-white/10 rounded-lg text-white/70 hover:text-white transition-all">
                                <ArrowLeft size={20} />
                            </button>
                        </Link>
                        <div className="flex items-center gap-2 text-sm text-slate-400">
                            <span>{task.projectTitle || 'Project'}</span>
                            <ChevronRight size={14} />
                            <span className="text-white">{task.title}</span>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <button className="p-2 hover:bg-white/10 rounded-lg text-white/70 hover:text-white">
                            <MoreHorizontal size={20} />
                        </button>
                    </div>
                </div>
            </header>

            {/* Main Content */}
            <div className="flex-1 flex overflow-hidden">
                {/* Left Panel - Task Info */}
                <div className="flex-1 overflow-y-auto p-6 border-r border-white/10">
                    {/* Task Header */}
                    <div className="mb-6">
                        <div className="flex items-start gap-4 mb-4">
                            <div
                                className="w-4 h-4 rounded-full mt-1"
                                style={{ backgroundColor: getPriorityColor(task.priority) }}
                            />
                            <div className="flex-1">
                                <h1 className="text-2xl font-bold text-white mb-2">{task.title}</h1>
                                <p className="text-slate-400">{task.description || 'No description'}</p>
                            </div>
                        </div>

                        {/* Status Selector */}
                        <div className="flex flex-wrap gap-2 mt-4">
                            {(['idea', 'in_progress', 'review', 'completed'] as const).map(status => {
                                const config = statusConfig[status];
                                const Icon = config.icon;
                                const isActive = task.status === status;
                                return (
                                    <button
                                        key={status}
                                        onClick={() => handleStatusChange(status)}
                                        className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all ${isActive
                                                ? 'bg-indigo-600 text-white'
                                                : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-white'
                                            }`}
                                    >
                                        <Icon size={14} />
                                        {getStatusLabel(status)}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Task Meta */}
                    <div className="grid grid-cols-2 gap-4 mb-6">
                        <div className="bg-slate-800/50 rounded-xl p-4 border border-white/5">
                            <div className="flex items-center gap-2 text-slate-400 text-xs mb-2">
                                <User size={12} /> Assignee
                            </div>
                            <div className="text-white font-medium">{task.assigneeName}</div>
                        </div>
                        <div className="bg-slate-800/50 rounded-xl p-4 border border-white/5">
                            <div className="flex items-center gap-2 text-slate-400 text-xs mb-2">
                                <Tag size={12} /> Priority
                            </div>
                            <div
                                className="text-white font-medium"
                                style={{ color: getPriorityColor(task.priority) }}
                            >
                                {getPriorityLabel(task.priority)}
                            </div>
                        </div>
                        <div className="bg-slate-800/50 rounded-xl p-4 border border-white/5">
                            <div className="flex items-center gap-2 text-slate-400 text-xs mb-2">
                                <Calendar size={12} /> Due Date
                            </div>
                            <div className="text-white font-medium">
                                {task.dueDate
                                    ? new Date(task.dueDate.seconds * 1000).toLocaleDateString('th-TH', {
                                        day: 'numeric', month: 'long', year: 'numeric'
                                    })
                                    : 'Not set'
                                }
                            </div>
                        </div>
                        <div className="bg-slate-800/50 rounded-xl p-4 border border-white/5">
                            <div className="flex items-center gap-2 text-slate-400 text-xs mb-2">
                                <Clock size={12} /> Created
                            </div>
                            <div className="text-white font-medium">
                                {task.createdAt
                                    ? new Date(task.createdAt.seconds * 1000).toLocaleDateString('th-TH', {
                                        day: 'numeric', month: 'long', year: 'numeric'
                                    })
                                    : '-'
                                }
                            </div>
                        </div>
                    </div>

                    {/* Tags */}
                    {task.tags.length > 0 && (
                        <div className="mb-6">
                            <h3 className="text-sm text-slate-400 mb-2">Tags</h3>
                            <div className="flex flex-wrap gap-2">
                                {task.tags.map(tag => (
                                    <span key={tag} className="px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 text-sm">
                                        {tag}
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Preview Area */}
                    <div className="mb-6">
                        <h3 className="text-sm text-slate-400 mb-2">Preview</h3>
                        <div className="aspect-video bg-slate-800/50 rounded-xl border border-white/10 flex items-center justify-center">
                            {assets.length > 0 && assets[0].type === 'image' ? (
                                <img
                                    src={assets[0].url}
                                    alt={assets[0].name}
                                    className="max-w-full max-h-full object-contain rounded-lg"
                                />
                            ) : (
                                <div className="text-slate-500 text-center">
                                    <ImageIcon size={48} className="mx-auto mb-2 opacity-50" />
                                    <p>No preview available</p>
                                    <p className="text-xs">Upload assets to see preview</p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Right Panel - Activity */}
                <div className="w-96 flex flex-col bg-black/20">
                    {/* Tabs */}
                    <div className="flex border-b border-white/10">
                        {[
                            { id: 'comments', label: 'Comments', icon: MessageCircle, count: comments.length },
                            { id: 'assets', label: 'Assets', icon: Paperclip, count: assets.length },
                            { id: 'history', label: 'History', icon: History, count: 0 },
                        ].map(tab => (
                            <button
                                key={tab.id}
                                onClick={() => setActiveTab(tab.id as any)}
                                className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 text-sm transition-all ${activeTab === tab.id
                                        ? 'text-white border-b-2 border-indigo-500'
                                        : 'text-slate-400 hover:text-white'
                                    }`}
                            >
                                <tab.icon size={14} />
                                <span>{tab.label}</span>
                                {tab.count > 0 && (
                                    <span className="px-1.5 py-0.5 rounded-full bg-white/10 text-xs">
                                        {tab.count}
                                    </span>
                                )}
                            </button>
                        ))}
                    </div>

                    {/* Tab Content */}
                    <div className="flex-1 overflow-y-auto p-4">
                        {activeTab === 'comments' && (
                            <div className="space-y-3">
                                {comments.map(comment => (
                                    <div key={comment.id} className="bg-slate-800/50 rounded-lg p-3">
                                        <div className="flex items-center gap-2 mb-2">
                                            <div className="w-6 h-6 rounded-full bg-indigo-600 flex items-center justify-center text-xs text-white font-bold">
                                                {comment.userName.charAt(0).toUpperCase()}
                                            </div>
                                            <span className="text-sm text-white font-medium">{comment.userName}</span>
                                            <span className="text-xs text-slate-500">
                                                {comment.createdAt && new Date(comment.createdAt.seconds * 1000).toLocaleDateString('th-TH')}
                                            </span>
                                        </div>
                                        <p className="text-sm text-slate-300">{comment.content}</p>
                                    </div>
                                ))}
                                {comments.length === 0 && (
                                    <div className="text-center text-slate-500 py-8">
                                        <MessageCircle size={32} className="mx-auto mb-2 opacity-50" />
                                        <p className="text-sm">No comments yet</p>
                                    </div>
                                )}
                            </div>
                        )}

                        {activeTab === 'assets' && (
                            <div className="space-y-2">
                                {assets.map(asset => (
                                    <div key={asset.id} className="flex items-center gap-3 p-3 bg-slate-800/50 rounded-lg">
                                        <div className="w-10 h-10 rounded bg-slate-700 flex items-center justify-center">
                                            {asset.type === 'image' && <ImageIcon size={16} className="text-blue-400" />}
                                            {asset.type === 'video' && <Video size={16} className="text-purple-400" />}
                                            {asset.type === 'document' && <FileText size={16} className="text-amber-400" />}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="text-sm text-white truncate">{asset.name}</div>
                                            <div className="text-xs text-slate-500">
                                                v{asset.version} • {(asset.size / 1024).toFixed(1)} KB
                                            </div>
                                        </div>
                                    </div>
                                ))}
                                {assets.length === 0 && (
                                    <div className="text-center text-slate-500 py-8">
                                        <Paperclip size={32} className="mx-auto mb-2 opacity-50" />
                                        <p className="text-sm">No assets yet</p>
                                    </div>
                                )}
                            </div>
                        )}

                        {activeTab === 'history' && (
                            <div className="text-center text-slate-500 py-8">
                                <History size={32} className="mx-auto mb-2 opacity-50" />
                                <p className="text-sm">History coming soon</p>
                            </div>
                        )}
                    </div>

                    {/* Comment Input */}
                    {activeTab === 'comments' && (
                        <div className="p-4 border-t border-white/10">
                            <div className="flex gap-2">
                                <input
                                    type="text"
                                    value={newComment}
                                    onChange={(e) => setNewComment(e.target.value)}
                                    placeholder="Add a comment..."
                                    className="flex-1 px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                                    onKeyDown={(e) => e.key === 'Enter' && handleAddComment()}
                                />
                                <button
                                    onClick={handleAddComment}
                                    disabled={!newComment.trim()}
                                    className="p-2 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-white disabled:opacity-50 transition-all"
                                >
                                    <Send size={18} />
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
