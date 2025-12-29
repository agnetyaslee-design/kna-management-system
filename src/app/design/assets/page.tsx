"use client";

import React, { useEffect, useState, useRef } from 'react';
import { db } from "@/lib/firebase";
import { collection, onSnapshot, query, orderBy, where } from 'firebase/firestore';
import { COL } from "@/lib/collections";
import { useAuth } from "@/lib/useAuth";
import { usePermissions } from "@/lib/usePermissions";
import { AccessDenied } from "@/components/AccessDenied";
import {
    type StudioAsset, type StudioProject,
    createAsset
} from "@/lib/studioService";
import Link from "next/link";
import {
    ArrowLeft, Upload, Search, Filter, Grid, List,
    Image as ImageIcon, Video, FileText, Music, File,
    Folder, MoreHorizontal, Download, Trash2, Eye,
    X, ChevronDown, Tag
} from 'lucide-react';

const ASSET_TYPE_CONFIG: Record<string, { icon: any; color: string; label: string }> = {
    image: { icon: ImageIcon, color: 'text-blue-400', label: 'รูปภาพ' },
    video: { icon: Video, color: 'text-purple-400', label: 'วิดีโอ' },
    document: { icon: FileText, color: 'text-amber-400', label: 'เอกสาร' },
    audio: { icon: Music, color: 'text-pink-400', label: 'เสียง' },
    other: { icon: File, color: 'text-slate-400', label: 'อื่นๆ' },
};

export default function AssetLibraryPage() {
    const { user, loading: authLoading } = useAuth();
    const { hasPermission, loading: permLoading } = usePermissions();

    const [projects, setProjects] = useState<StudioProject[]>([]);
    const [assets, setAssets] = useState<StudioAsset[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedProject, setSelectedProject] = useState<string>('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
    const [typeFilter, setTypeFilter] = useState<string>('all');
    const [selectedAsset, setSelectedAsset] = useState<StudioAsset | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Fetch projects
    useEffect(() => {
        if (!user) return;

        const q = query(collection(db, COL.studioProjects), orderBy("createdAt", "desc"));
        const unsubscribe = onSnapshot(q, (snapshot) => {
            const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as StudioProject));
            setProjects(data);
        });

        return () => unsubscribe();
    }, [user]);

    // Fetch assets
    useEffect(() => {
        if (!user) return;

        let q;
        if (selectedProject !== 'all') {
            q = query(
                collection(db, COL.studioAssets),
                where("projectId", "==", selectedProject),
                orderBy("createdAt", "desc")
            );
        } else {
            q = query(collection(db, COL.studioAssets), orderBy("createdAt", "desc"));
        }

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as StudioAsset));
            setAssets(data);
            setLoading(false);
        });

        return () => unsubscribe();
    }, [user, selectedProject]);

    // Filter assets
    const filteredAssets = assets.filter(asset => {
        const matchSearch = !searchQuery ||
            asset.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            asset.tags.some(t => t.toLowerCase().includes(searchQuery.toLowerCase()));
        const matchType = typeFilter === 'all' || asset.type === typeFilter;
        return matchSearch && matchType;
    });

    // Group by type for stats
    const assetsByType = assets.reduce((acc, asset) => {
        acc[asset.type] = (acc[asset.type] || 0) + 1;
        return acc;
    }, {} as Record<string, number>);

    // Handle file upload (mock)
    const handleUpload = async (files: FileList | null) => {
        if (!files || !user || selectedProject === 'all') {
            if (selectedProject === 'all') alert('กรุณาเลือกโปรเจกต์ก่อนอัปโหลด');
            return;
        }

        for (const file of Array.from(files)) {
            const type = file.type.startsWith('image') ? 'image'
                : file.type.startsWith('video') ? 'video'
                    : file.type.startsWith('audio') ? 'audio'
                        : file.type.includes('pdf') || file.type.includes('document') ? 'document'
                            : 'other';

            try {
                // In production, upload to Firebase Storage first
                await createAsset({
                    projectId: selectedProject,
                    name: file.name,
                    type: type as any,
                    url: URL.createObjectURL(file), // Mock URL
                    size: file.size,
                    uploadedBy: user.uid,
                    uploadedByName: user.displayName || user.email || "Unknown",
                });
            } catch (error) {
                console.error("Error uploading:", error);
            }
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
                    <p>Loading Assets...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="h-screen w-full bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950/30 flex flex-col overflow-hidden">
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
                                <Folder className="text-emerald-400" size={20} />
                                Asset Library
                            </h1>
                            <p className="text-xs text-slate-400">จัดการไฟล์และสื่อทั้งหมด</p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        <input
                            ref={fileInputRef}
                            type="file"
                            multiple
                            accept="image/*,video/*,audio/*,.pdf,.doc,.docx"
                            className="hidden"
                            onChange={(e) => handleUpload(e.target.files)}
                        />
                        <button
                            onClick={() => fileInputRef.current?.click()}
                            className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-lg text-white text-sm font-medium transition-all"
                        >
                            <Upload size={16} />
                            <span className="hidden md:inline">Upload</span>
                        </button>
                    </div>
                </div>
            </header>

            {/* Filters */}
            <div className="flex-shrink-0 px-4 py-3 border-b border-white/5 bg-black/20 flex flex-wrap items-center gap-4">
                {/* Project Filter */}
                <select
                    value={selectedProject}
                    onChange={(e) => setSelectedProject(e.target.value)}
                    className="px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:border-emerald-500 focus:outline-none"
                >
                    <option value="all">All Projects</option>
                    {projects.map(p => (
                        <option key={p.id} value={p.id}>{p.title}</option>
                    ))}
                </select>

                {/* Type Filter */}
                <div className="flex gap-1 bg-slate-800 rounded-lg p-1">
                    <button
                        onClick={() => setTypeFilter('all')}
                        className={`px-3 py-1.5 rounded text-xs font-medium transition-all ${typeFilter === 'all' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                            }`}
                    >
                        All ({assets.length})
                    </button>
                    {Object.entries(ASSET_TYPE_CONFIG).map(([type, config]) => (
                        <button
                            key={type}
                            onClick={() => setTypeFilter(type)}
                            className={`flex items-center gap-1 px-3 py-1.5 rounded text-xs font-medium transition-all ${typeFilter === type ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                                }`}
                        >
                            <config.icon size={12} />
                            {assetsByType[type] || 0}
                        </button>
                    ))}
                </div>

                {/* Search */}
                <div className="flex-1 relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={16} />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search files..."
                        className="w-full pl-9 pr-4 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                    />
                </div>

                {/* View Toggle */}
                <div className="flex bg-slate-800 rounded-lg p-1">
                    <button
                        onClick={() => setViewMode('grid')}
                        className={`p-2 rounded ${viewMode === 'grid' ? 'bg-slate-700 text-white' : 'text-slate-400'}`}
                    >
                        <Grid size={16} />
                    </button>
                    <button
                        onClick={() => setViewMode('list')}
                        className={`p-2 rounded ${viewMode === 'list' ? 'bg-slate-700 text-white' : 'text-slate-400'}`}
                    >
                        <List size={16} />
                    </button>
                </div>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-4">
                {viewMode === 'grid' ? (
                    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                        {filteredAssets.map(asset => {
                            const config = ASSET_TYPE_CONFIG[asset.type];
                            return (
                                <div
                                    key={asset.id}
                                    onClick={() => setSelectedAsset(asset)}
                                    className="group bg-slate-800/50 rounded-xl border border-white/10 overflow-hidden cursor-pointer hover:border-emerald-500/50 transition-all"
                                >
                                    {/* Preview */}
                                    <div className="aspect-square bg-slate-900 flex items-center justify-center relative">
                                        {asset.type === 'image' && asset.url ? (
                                            <img
                                                src={asset.url}
                                                alt={asset.name}
                                                className="w-full h-full object-cover"
                                            />
                                        ) : (
                                            <config.icon size={32} className={`${config.color} opacity-50`} />
                                        )}

                                        {/* Hover Actions */}
                                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                                            <button className="p-2 bg-white/20 rounded-lg hover:bg-white/30">
                                                <Eye size={16} className="text-white" />
                                            </button>
                                            <button className="p-2 bg-white/20 rounded-lg hover:bg-white/30">
                                                <Download size={16} className="text-white" />
                                            </button>
                                        </div>
                                    </div>

                                    {/* Info */}
                                    <div className="p-3">
                                        <div className="text-sm text-white truncate font-medium">{asset.name}</div>
                                        <div className="flex items-center justify-between text-xs text-slate-500 mt-1">
                                            <span>v{asset.version}</span>
                                            <span>{(asset.size / 1024).toFixed(1)} KB</span>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <div className="space-y-2">
                        {filteredAssets.map(asset => {
                            const config = ASSET_TYPE_CONFIG[asset.type];
                            return (
                                <div
                                    key={asset.id}
                                    onClick={() => setSelectedAsset(asset)}
                                    className="flex items-center gap-4 p-4 bg-slate-800/50 rounded-xl border border-white/10 cursor-pointer hover:border-emerald-500/50 transition-all"
                                >
                                    <div className="w-12 h-12 rounded-lg bg-slate-900 flex items-center justify-center">
                                        {asset.type === 'image' && asset.url ? (
                                            <img src={asset.url} alt="" className="w-full h-full object-cover rounded-lg" />
                                        ) : (
                                            <config.icon size={20} className={config.color} />
                                        )}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="text-white font-medium truncate">{asset.name}</div>
                                        <div className="text-xs text-slate-500">
                                            v{asset.version} • {(asset.size / 1024).toFixed(1)} KB • {asset.uploadedByName}
                                        </div>
                                    </div>
                                    {asset.tags.length > 0 && (
                                        <div className="flex gap-1">
                                            {asset.tags.slice(0, 2).map(tag => (
                                                <span key={tag} className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-xs">
                                                    {tag}
                                                </span>
                                            ))}
                                        </div>
                                    )}
                                    <button className="p-2 hover:bg-white/10 rounded-lg text-slate-400">
                                        <MoreHorizontal size={16} />
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                )}

                {filteredAssets.length === 0 && (
                    <div className="text-center py-12">
                        <Folder size={48} className="mx-auto text-slate-600 mb-4" />
                        <p className="text-slate-400">ไม่มีไฟล์</p>
                        <p className="text-slate-500 text-sm">อัปโหลดไฟล์เพื่อเริ่มต้น</p>
                    </div>
                )}
            </div>

            {/* Asset Preview Modal */}
            {selectedAsset && (
                <div className="fixed inset-0 bg-black/90 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-slate-900 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden border border-white/10">
                        {/* Header */}
                        <div className="flex items-center justify-between p-4 border-b border-white/10">
                            <h3 className="text-white font-medium truncate">{selectedAsset.name}</h3>
                            <button
                                onClick={() => setSelectedAsset(null)}
                                className="text-slate-400 hover:text-white"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        {/* Preview */}
                        <div className="aspect-video bg-black flex items-center justify-center">
                            {selectedAsset.type === 'image' && selectedAsset.url ? (
                                <img
                                    src={selectedAsset.url}
                                    alt={selectedAsset.name}
                                    className="max-w-full max-h-full object-contain"
                                />
                            ) : (
                                <div className="text-slate-500 text-center">
                                    <File size={64} className="mx-auto mb-2 opacity-50" />
                                    <p>Preview not available</p>
                                </div>
                            )}
                        </div>

                        {/* Info */}
                        <div className="p-4 space-y-3">
                            <div className="grid grid-cols-3 gap-4 text-sm">
                                <div>
                                    <div className="text-slate-500 text-xs">Type</div>
                                    <div className="text-white">{ASSET_TYPE_CONFIG[selectedAsset.type]?.label}</div>
                                </div>
                                <div>
                                    <div className="text-slate-500 text-xs">Size</div>
                                    <div className="text-white">{(selectedAsset.size / 1024).toFixed(1)} KB</div>
                                </div>
                                <div>
                                    <div className="text-slate-500 text-xs">Version</div>
                                    <div className="text-white">v{selectedAsset.version}</div>
                                </div>
                            </div>
                            <div className="flex gap-2">
                                <button className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-500">
                                    <Download size={16} /> Download
                                </button>
                                <button className="px-4 py-2 bg-slate-800 text-slate-300 rounded-lg hover:bg-slate-700">
                                    <Trash2 size={16} />
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
