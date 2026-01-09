"use client";

import React, { Suspense, useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import { db } from "@/lib/firebase";
import { collection, onSnapshot, query, orderBy, where, doc, updateDoc } from 'firebase/firestore';
import { COL } from "@/lib/collections";
import { useAuth } from "@/lib/useAuth";
import { usePermissions } from "@/lib/usePermissions";
import { AccessDenied } from "@/components/AccessDenied";
import {
    type StudioProject, type StudioTask, type TaskStatus,
    getStatusColor, getStatusLabel, getPriorityColor, getPriorityLabel,
    createTask, updateTask, createProject
} from "@/lib/studioService";
import Link from "next/link";
import {
    ArrowLeft, Plus, MoreHorizontal, Clock, User, Calendar,
    GripVertical, CheckCircle, Circle, AlertTriangle, Zap,
    Filter, Search, ChevronDown, X, Folder
} from 'lucide-react';

const TASK_STATUSES: TaskStatus[] = ['idea', 'in_progress', 'review', 'completed'];

const STATUS_CONFIG: Record<TaskStatus, { label: string; icon: any; color: string; bg: string }> = {
    idea: { label: '💡 Ideas', icon: Circle, color: 'text-slate-400', bg: 'bg-slate-800/50' },
    in_progress: { label: '🔨 In Progress', icon: Zap, color: 'text-blue-400', bg: 'bg-blue-900/30' },
    review: { label: '👁️ Review', icon: AlertTriangle, color: 'text-amber-400', bg: 'bg-amber-900/30' },
    completed: { label: '✅ Completed', icon: CheckCircle, color: 'text-emerald-400', bg: 'bg-emerald-900/30' },
};

export default function ProjectWorkspacePage() {
    return (
        <Suspense
            fallback={
                <div className="h-screen w-full bg-slate-950 flex items-center justify-center">
                    <div className="text-white text-center">
                        <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                        <p>Loading Projects...</p>
                    </div>
                </div>
            }
        >
            <ProjectWorkspaceContent />
        </Suspense>
    );
}

function ProjectWorkspaceContent() {
    const searchParams = useSearchParams();
    const projectId = searchParams.get('id');
    const { user, loading: authLoading } = useAuth();
    const { hasPermission, loading: permLoading } = usePermissions();

    const [projects, setProjects] = useState<StudioProject[]>([]);
    const [tasks, setTasks] = useState<StudioTask[]>([]);
    const [selectedProject, setSelectedProject] = useState<StudioProject | null>(null);
    const [loading, setLoading] = useState(true);
    const [showNewTaskModal, setShowNewTaskModal] = useState(false);
    const [newTaskStatus, setNewTaskStatus] = useState<TaskStatus>('idea');
    const [searchQuery, setSearchQuery] = useState('');
    const [draggedTask, setDraggedTask] = useState<StudioTask | null>(null);

    // Fetch projects
    useEffect(() => {
        if (!user) return;

        const q = query(collection(db, COL.studioProjects), orderBy("createdAt", "desc"));
        const unsubscribe = onSnapshot(q, (snapshot) => {
            const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as StudioProject));
            setProjects(data);

            // Auto-select project from URL or first project
            if (projectId) {
                const found = data.find(p => p.id === projectId);
                if (found) setSelectedProject(found);
            } else if (data.length > 0 && !selectedProject) {
                setSelectedProject(data[0]);
            }
            setLoading(false);
        });

        return () => unsubscribe();
    }, [user, projectId]);

    // Fetch tasks for selected project
    useEffect(() => {
        if (!user || !selectedProject) {
            setTasks([]);
            return;
        }

        const q = query(
            collection(db, COL.studioTasks),
            where("projectId", "==", selectedProject.id),
            orderBy("order", "asc")
        );

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as StudioTask));
            setTasks(data);
        });

        return () => unsubscribe();
    }, [user, selectedProject]);

    // Handle drag & drop
    const handleDragStart = (task: StudioTask) => {
        setDraggedTask(task);
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
    };

    const handleDrop = async (newStatus: TaskStatus) => {
        if (!draggedTask || draggedTask.status === newStatus) {
            setDraggedTask(null);
            return;
        }

        try {
            await updateTask(draggedTask.id, { status: newStatus });
        } catch (error) {
            console.error("Error updating task:", error);
        }
        setDraggedTask(null);
    };

    // Create new task
    const handleCreateTask = async (title: string) => {
        if (!user || !selectedProject) return;
        try {
            await createTask({
                projectId: selectedProject.id,
                projectTitle: selectedProject.title,
                title,
                status: newTaskStatus,
                assigneeId: user.uid,
                assigneeName: user.displayName || user.email || "Unknown",
                order: tasks.filter(t => t.status === newTaskStatus).length,
            });
        } catch (error) {
            console.error("Error creating task:", error);
        }
        setShowNewTaskModal(false);
    };

    // Filter tasks by search
    const filteredTasks = tasks.filter(task =>
        task.title.toLowerCase().includes(searchQuery.toLowerCase())
    );

    // Group tasks by status
    const tasksByStatus = TASK_STATUSES.reduce((acc, status) => {
        acc[status] = filteredTasks.filter(t => t.status === status);
        return acc;
    }, {} as Record<TaskStatus, StudioTask[]>);

    // Permission check
    if (!permLoading && !hasPermission("marketing.view")) {
        return <AccessDenied message="คุณไม่มีสิทธิ์เข้าถึง Creative Studio" />;
    }

    if (authLoading || permLoading || loading) {
        return (
            <div className="h-screen w-full bg-slate-950 flex items-center justify-center">
                <div className="text-white text-center">
                    <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                    <p>Loading Projects...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="h-screen w-full bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 flex flex-col overflow-hidden">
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
                                <Folder className="text-indigo-400" size={20} />
                                Project Workspace
                            </h1>
                            <p className="text-xs text-slate-400">Kanban Board • Drag & Drop</p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        {/* Project Selector */}
                        <select
                            value={selectedProject?.id || ''}
                            onChange={(e) => {
                                const p = projects.find(p => p.id === e.target.value);
                                if (p) setSelectedProject(p);
                            }}
                            className="px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:border-indigo-500 focus:outline-none"
                        >
                            {projects.map(p => (
                                <option key={p.id} value={p.id}>{p.title}</option>
                            ))}
                        </select>

                        {/* Search */}
                        <div className="relative hidden md:block">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={16} />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search tasks..."
                                className="pl-9 pr-4 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm placeholder-slate-500 focus:border-indigo-500 focus:outline-none w-48"
                            />
                        </div>

                        <button
                            onClick={() => { setNewTaskStatus('idea'); setShowNewTaskModal(true); }}
                            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-white text-sm font-medium transition-all"
                        >
                            <Plus size={16} />
                            <span className="hidden md:inline">New Task</span>
                        </button>
                    </div>
                </div>
            </header>

            {/* Project Info Bar */}
            {selectedProject && (
                <div className="flex-shrink-0 px-4 py-2 border-b border-white/5 bg-black/20 flex items-center gap-4">
                    <div
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: selectedProject.color }}
                    />
                    <span className="text-white font-medium">{selectedProject.title}</span>
                    <span className="text-slate-400 text-sm">•</span>
                    <span className="text-slate-400 text-sm">{tasks.length} Tasks</span>
                    <span className="text-slate-400 text-sm">•</span>
                    <span className={`text-sm ${getPriorityColor(selectedProject.priority).replace('#', 'text-')}`}>
                        {getPriorityLabel(selectedProject.priority)}
                    </span>
                </div>
            )}

            {/* Kanban Board */}
            <div className="flex-1 overflow-x-auto p-4">
                <div className="flex gap-4 h-full min-w-max">
                    {TASK_STATUSES.map(status => {
                        const config = STATUS_CONFIG[status];
                        const statusTasks = tasksByStatus[status];

                        return (
                            <div
                                key={status}
                                className={`w-80 flex-shrink-0 rounded-xl ${config.bg} border border-white/10 flex flex-col`}
                                onDragOver={handleDragOver}
                                onDrop={() => handleDrop(status)}
                            >
                                {/* Lane Header */}
                                <div className="p-3 border-b border-white/10 flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <config.icon size={16} className={config.color} />
                                        <span className="text-white font-medium text-sm">{config.label}</span>
                                        <span className="px-2 py-0.5 rounded-full bg-white/10 text-xs text-slate-400">
                                            {statusTasks.length}
                                        </span>
                                    </div>
                                    <button
                                        onClick={() => { setNewTaskStatus(status); setShowNewTaskModal(true); }}
                                        className="p-1 hover:bg-white/10 rounded text-slate-400 hover:text-white transition-all"
                                    >
                                        <Plus size={16} />
                                    </button>
                                </div>

                                {/* Tasks */}
                                <div className="flex-1 overflow-y-auto p-2 space-y-2">
                                    {statusTasks.map(task => (
                                        <TaskCard
                                            key={task.id}
                                            task={task}
                                            onDragStart={() => handleDragStart(task)}
                                            isDragging={draggedTask?.id === task.id}
                                        />
                                    ))}

                                    {statusTasks.length === 0 && (
                                        <div className="p-4 text-center text-slate-500 text-sm">
                                            No tasks
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* New Task Modal */}
            <NewTaskModal
                open={showNewTaskModal}
                status={newTaskStatus}
                onClose={() => setShowNewTaskModal(false)}
                onCreate={handleCreateTask}
            />
        </div>
    );
}

// --- Task Card ---

function TaskCard({ task, onDragStart, isDragging }: {
    task: StudioTask;
    onDragStart: () => void;
    isDragging: boolean;
}) {
    return (
        <Link href={`/design/tasks/${task.id}`}>
            <div
                draggable
                onDragStart={onDragStart}
                className={`bg-slate-800/80 rounded-lg p-3 border border-white/10 cursor-pointer hover:border-indigo-500/50 transition-all group ${isDragging ? 'opacity-50 scale-95' : ''
                    }`}
            >
                {/* Priority & Drag Handle */}
                <div className="flex items-center justify-between mb-2">
                    <div
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: getPriorityColor(task.priority) }}
                    />
                    <GripVertical size={14} className="text-slate-600 opacity-0 group-hover:opacity-100 transition-opacity cursor-grab" />
                </div>

                {/* Title */}
                <h4 className="text-white text-sm font-medium mb-2 line-clamp-2">{task.title}</h4>

                {/* Tags */}
                {task.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 mb-2">
                        {task.tags.slice(0, 3).map(tag => (
                            <span key={tag} className="px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 text-xs">
                                {tag}
                            </span>
                        ))}
                    </div>
                )}

                {/* Footer */}
                <div className="flex items-center justify-between text-xs text-slate-400">
                    <div className="flex items-center gap-1">
                        <User size={12} />
                        <span className="truncate max-w-[80px]">{task.assigneeName}</span>
                    </div>
                    {task.dueDate && (
                        <div className="flex items-center gap-1">
                            <Calendar size={12} />
                            <span>{new Date(task.dueDate.seconds * 1000).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })}</span>
                        </div>
                    )}
                </div>
            </div>
        </Link>
    );
}

// --- New Task Modal ---

function NewTaskModal({ open, status, onClose, onCreate }: {
    open: boolean;
    status: TaskStatus;
    onClose: () => void;
    onCreate: (title: string) => void;
}) {
    const [title, setTitle] = useState('');

    if (!open) return null;

    const config = STATUS_CONFIG[status];

    return (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-slate-900 rounded-2xl p-6 w-full max-w-md border border-white/10">
                <div className="flex items-center justify-between mb-4">
                    <h2 className="text-lg font-bold text-white flex items-center gap-2">
                        <config.icon size={20} className={config.color} />
                        Add to {config.label}
                    </h2>
                    <button onClick={onClose} className="text-slate-400 hover:text-white">
                        <X size={20} />
                    </button>
                </div>

                <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Task title..."
                    className="w-full px-4 py-3 bg-slate-800 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none mb-4"
                    autoFocus
                    onKeyDown={(e) => {
                        if (e.key === 'Enter' && title.trim()) {
                            onCreate(title);
                            setTitle('');
                        }
                    }}
                />

                <div className="flex gap-3">
                    <button
                        onClick={onClose}
                        className="flex-1 px-4 py-2 bg-slate-800 text-slate-300 rounded-lg hover:bg-slate-700 transition-all"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={() => { onCreate(title); setTitle(''); }}
                        disabled={!title.trim()}
                        className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-500 transition-all disabled:opacity-50"
                    >
                        Create Task
                    </button>
                </div>
            </div>
        </div>
    );
}
