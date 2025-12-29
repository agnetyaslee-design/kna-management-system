"use client";

import React, { useEffect, useState, useMemo } from 'react';
import Link from "next/link";
import { collection, onSnapshot, query, orderBy, deleteDoc, doc, updateDoc, Timestamp } from 'firebase/firestore';
import { db } from "@/lib/firebase";
import { COL } from "@/lib/collections";
import { AppLayout } from "@/components/AppLayout";
import {
    ArrowLeft,
    Search,
    Filter,
    SortAsc,
    Calendar,
    MoreHorizontal,
    Trash2,
    Edit,
    Eye,
    TrendingUp,
    TrendingDown,
    X
} from 'lucide-react';

// Campaign Type (matching marketing page.tsx)
interface Campaign {
    id: string;
    name: string;
    platform: string;
    budget: number;
    status: string;
    reach?: number;
    clicks?: number;
    leads?: number;
    orders?: number;
    revenue?: number;
    roi: number;
    createdAt?: Timestamp;
}

// Formatter Helpers
function thb(n: number) {
    return new Intl.NumberFormat("th-TH", {
        style: "currency",
        currency: "THB",
        maximumFractionDigits: 0
    }).format(n);
}

function num(n: number) {
    if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M';
    if (n >= 1000) return (n / 1000).toFixed(1) + 'K';
    return n.toLocaleString();
}

function formatDate(timestamp: any) {
    if (!timestamp) return '-';
    const date = timestamp instanceof Timestamp ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });
}

// --- Components ---

function CampaignCard({ campaign, onView, onDelete }: {
    campaign: Campaign,
    onView: () => void,
    onDelete: () => void
}) {
    const platformColor = {
        'Facebook': 'bg-blue-600',
        'TikTok': 'bg-black',
        'LINE': 'bg-green-500',
        'Other': 'bg-gray-500'
    }[campaign.platform] || 'bg-gray-500';

    const platformIcon = {
        'Facebook': 'FB',
        'TikTok': 'TT',
        'LINE': 'LN',
        'Other': 'Ot'
    }[campaign.platform] || 'Ot';

    return (
        <div className="group relative bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-lg transition-all duration-300 overflow-hidden">
            {/* Status Badge */}
            <div className={`absolute top-4 right-4 px-3 py-1 rounded-full text-xs font-bold ${campaign.status === 'Active'
                ? 'bg-green-100 text-green-700'
                : campaign.status === 'Completed'
                    ? 'bg-slate-100 text-slate-600'
                    : 'bg-yellow-100 text-yellow-700'
                }`}>
                {campaign.status}
            </div>

            <div className="p-6">
                {/* Header */}
                <div className="flex items-start gap-4 mb-4">
                    <div className={`h-12 w-12 rounded-xl flex items-center justify-center text-white font-bold ${platformColor}`}>
                        {platformIcon}
                    </div>
                    <div className="flex-1 min-w-0">
                        <h3 className="font-bold text-lg text-slate-800 truncate">{campaign.name}</h3>
                        <p className="text-sm text-slate-500">{campaign.platform}</p>
                    </div>
                </div>

                {/* Stats Grid */}
                <div className="grid grid-cols-2 gap-4 mb-4">
                    <div className="bg-slate-50 rounded-xl p-3">
                        <p className="text-xs text-slate-400 mb-1">งบประมาณ</p>
                        <p className="font-bold text-slate-800">{thb(campaign.budget)}</p>
                    </div>
                    <div className="bg-slate-50 rounded-xl p-3">
                        <p className="text-xs text-slate-400 mb-1">รายได้</p>
                        <p className="font-bold text-emerald-600">{thb(campaign.revenue || 0)}</p>
                    </div>
                    <div className="bg-slate-50 rounded-xl p-3">
                        <p className="text-xs text-slate-400 mb-1">การเข้าถึง</p>
                        <p className="font-bold text-slate-800">{num(campaign.reach || 0)}</p>
                    </div>
                    <div className="bg-slate-50 rounded-xl p-3">
                        <p className="text-xs text-slate-400 mb-1">ROI</p>
                        <p className={`font-bold flex items-center gap-1 ${campaign.roi >= 1 ? 'text-emerald-600' : 'text-rose-600'}`}>
                            {campaign.roi >= 1 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                            {campaign.roi}x
                        </p>
                    </div>
                </div>

                {/* Conversion Stats */}
                <div className="flex gap-4 text-xs text-slate-500 mb-4 border-t border-slate-100 pt-4">
                    <span>Clicks: {num(campaign.clicks || 0)}</span>
                    <span>Leads: {num(campaign.leads || 0)}</span>
                    <span>Orders: {num(campaign.orders || 0)}</span>
                </div>

                {/* Actions */}
                <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                        onClick={onView}
                        className="flex-1 py-2 bg-blue-50 text-blue-600 rounded-xl text-sm font-medium hover:bg-blue-100 flex items-center justify-center gap-2"
                    >
                        <Eye size={16} /> ดูรายละเอียด
                    </button>
                    <button
                        onClick={onDelete}
                        className="p-2 bg-rose-50 text-rose-600 rounded-xl hover:bg-rose-100"
                    >
                        <Trash2 size={16} />
                    </button>
                </div>
            </div>

            {/* Created Date Footer */}
            <div className="px-6 py-3 bg-slate-50 border-t border-slate-100 text-xs text-slate-400 flex items-center gap-2">
                <Calendar size={12} /> สร้างเมื่อ {formatDate(campaign.createdAt)}
            </div>
        </div>
    );
}

function CampaignDetailModal({ campaign, onClose, onEdit }: { campaign: Campaign, onClose: () => void, onEdit: (c: Campaign) => void }) {
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
            <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
                {/* Header */}
                <div className="relative h-32 bg-gradient-to-r from-blue-600 to-indigo-600 p-6">
                    <button onClick={onClose} className="absolute top-4 right-4 text-white/80 hover:text-white bg-white/20 rounded-full p-2">
                        <X size={20} />
                    </button>
                    <div className="absolute bottom-6 left-6 flex items-center gap-4">
                        <div className={`h-16 w-16 rounded-2xl flex items-center justify-center text-white font-bold text-xl shadow-lg ${campaign.platform === 'Facebook' ? 'bg-blue-700' :
                            campaign.platform === 'TikTok' ? 'bg-black' :
                                campaign.platform === 'LINE' ? 'bg-green-600' : 'bg-gray-600'
                            }`}>
                            {campaign.platform === 'Facebook' ? 'FB' : campaign.platform === 'TikTok' ? 'TT' : campaign.platform === 'LINE' ? 'LN' : 'Ot'}
                        </div>
                        <div>
                            <h2 className="text-2xl font-bold text-white">{campaign.name}</h2>
                            <p className="text-white/80">{campaign.platform} • {campaign.status}</p>
                        </div>
                    </div>
                    {/* Edit Button in Header */}
                    <button
                        onClick={() => onEdit(campaign)}
                        className="absolute bottom-6 right-6 flex items-center gap-2 px-4 py-2 bg-white/20 hover:bg-white/30 text-white rounded-xl backdrop-blur-md border border-white/30 transition-all text-sm font-medium"
                    >
                        <Edit size={16} /> แก้ไขข้อมูล
                    </button>
                </div>

                {/* Content */}
                <div className="p-6 space-y-6">
                    {/* Main Stats */}
                    <div className="grid grid-cols-4 gap-4">
                        <div className="text-center p-4 bg-slate-50 rounded-xl border border-slate-100">
                            <p className="text-2xl font-bold text-slate-800">{thb(campaign.budget)}</p>
                            <p className="text-xs text-slate-500">งบประมาณ</p>
                        </div>
                        <div className="text-center p-4 bg-emerald-50 rounded-xl border border-emerald-100">
                            <p className="text-2xl font-bold text-emerald-600">{thb(campaign.revenue || 0)}</p>
                            <p className="text-xs text-emerald-600">รายได้</p>
                        </div>
                        <div className="text-center p-4 bg-blue-50 rounded-xl border border-blue-100">
                            <p className="text-2xl font-bold text-blue-600">{num(campaign.reach || 0)}</p>
                            <p className="text-xs text-blue-600">การเข้าถึง</p>
                        </div>
                        <div className="text-center p-4 bg-purple-50 rounded-xl border border-purple-100">
                            <p className={`text-2xl font-bold ${campaign.roi >= 1 ? 'text-purple-600' : 'text-rose-600'}`}>{campaign.roi}x</p>
                            <p className="text-xs text-purple-600">ROI</p>
                        </div>
                    </div>

                    {/* Funnel */}
                    <div className="space-y-3">
                        <div className="flex justify-between items-center">
                            <h4 className="font-bold text-slate-800">Conversion Funnel</h4>
                            <span className="text-xs text-slate-400">อัปเดตข้อมูลล่าสุดเพื่อดูความคุ้มค่า</span>
                        </div>
                        <div className="space-y-4">
                            {[
                                { label: 'Reach', value: campaign.reach || 0, color: 'bg-blue-500' },
                                { label: 'Clicks', value: campaign.clicks || 0, color: 'bg-indigo-500' },
                                { label: 'Leads', value: campaign.leads || 0, color: 'bg-purple-500' },
                                { label: 'Orders', value: campaign.orders || 0, color: 'bg-emerald-500' },
                            ].map((step, idx) => {
                                const maxValue = Math.max(campaign.reach || 0, 1);
                                const pct = Math.min(100, (step.value / maxValue) * 100);

                                return (
                                    <div key={idx} className="space-y-1">
                                        <div className="flex justify-between text-xs">
                                            <span className="font-medium text-slate-600">{step.label}</span>
                                            <span className="font-bold text-slate-800">{num(step.value)}</span>
                                        </div>
                                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                                            <div
                                                className={`h-full ${step.color} transition-all duration-1000 ease-out`}
                                                style={{ width: `${pct}%` }}
                                            />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Meta */}
                    <div className="flex justify-between text-sm text-slate-500 pt-4 border-t border-slate-100">
                        <span>สร้างเมื่อ: {formatDate(campaign.createdAt)}</span>
                        <span>ID: {campaign.id}</span>
                    </div>
                </div>
            </div>
        </div>
    );
}

function CampaignEditModal({ campaign, onClose, onSave }: { campaign: Campaign, onClose: () => void, onSave: (id: string, data: any) => Promise<void> }) {
    const [formData, setFormData] = useState({
        budget: campaign.budget || 0,
        reach: campaign.reach || 0,
        clicks: campaign.clicks || 0,
        leads: campaign.leads || 0,
        revenue: campaign.revenue || 0,
    });
    const [isSaving, setIsSaving] = useState(false);

    const roi = useMemo(() => {
        if (!formData.budget || formData.budget === 0) return 0;
        return Number((formData.revenue / formData.budget).toFixed(2));
    }, [formData.budget, formData.revenue]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSaving(true);
        try {
            await onSave(campaign.id, {
                ...formData,
                roi: roi,
                updatedAt: new Date()
            });
            onClose();
        } catch (error) {
            console.error("Error saving campaign:", error);
            alert("เกิดข้อผิดพลาดในการบันทึกข้อมูล");
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4 backdrop-blur-md">
            <div className="w-full max-w-lg bg-white rounded-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in slide-in-from-bottom-4 duration-300">
                <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                    <div>
                        <h3 className="text-xl font-bold text-slate-800">📝 แก้ไขข้อมูลแคมเปญ</h3>
                        <p className="text-sm text-slate-500">{campaign.name}</p>
                    </div>
                    <button onClick={onClose} className="text-slate-400 hover:text-slate-600 bg-white shadow-sm border border-slate-200 rounded-full p-2 transition-all hover:rotate-90">
                        <X size={20} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-5">
                    <div className="grid grid-cols-2 gap-5">
                        <div className="space-y-2">
                            <label className="text-sm font-semibold text-slate-700">งบประมาณ (฿)</label>
                            <input
                                type="number"
                                className="w-full px-4 py-3 rounded-2xl border border-slate-200 focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none transition-all font-medium"
                                value={formData.budget}
                                onChange={e => setFormData({ ...formData, budget: Number(e.target.value) })}
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-semibold text-slate-700">รายได้สะสม (฿)</label>
                            <input
                                type="number"
                                className="w-full px-4 py-3 rounded-2xl border border-slate-200 focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 outline-none transition-all font-medium text-emerald-600"
                                value={formData.revenue}
                                onChange={e => setFormData({ ...formData, revenue: Number(e.target.value) })}
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-semibold text-slate-700">การเข้าถึง (Reach)</label>
                            <input
                                type="number"
                                className="w-full px-4 py-3 rounded-2xl border border-slate-200 focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none transition-all font-medium"
                                value={formData.reach}
                                onChange={e => setFormData({ ...formData, reach: Number(e.target.value) })}
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-semibold text-slate-700">การคลิก (Clicks)</label>
                            <input
                                type="number"
                                className="w-full px-4 py-3 rounded-2xl border border-slate-200 focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none transition-all font-medium"
                                value={formData.clicks}
                                onChange={e => setFormData({ ...formData, clicks: Number(e.target.value) })}
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-semibold text-slate-700">Lead ที่ได้</label>
                            <input
                                type="number"
                                className="w-full px-4 py-3 rounded-2xl border border-slate-200 focus:ring-4 focus:ring-purple-500/10 focus:border-purple-500 outline-none transition-all font-medium"
                                value={formData.leads}
                                onChange={e => setFormData({ ...formData, leads: Number(e.target.value) })}
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-semibold text-slate-700">ROI (อัตโนมัติ)</label>
                            <div className={`w-full px-4 py-3 rounded-2xl border border-dashed flex items-center gap-2 font-bold ${roi >= 1 ? 'border-emerald-200 bg-emerald-50 text-emerald-600' : 'border-slate-200 bg-slate-50 text-slate-400'}`}>
                                {roi >= 1 ? <TrendingUp size={18} /> : <TrendingDown size={18} />}
                                <span>{roi}x</span>
                            </div>
                        </div>
                    </div>

                    <div className="pt-4 flex gap-3">
                        <button
                            type="button"
                            onClick={onClose}
                            className="flex-1 py-3.5 px-6 rounded-2xl border border-slate-200 font-bold text-slate-600 hover:bg-slate-50 transition-all"
                        >
                            ยกเลิก
                        </button>
                        <button
                            type="submit"
                            disabled={isSaving}
                            className="flex-[2] py-3.5 px-6 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-bold shadow-lg shadow-blue-500/25 hover:shadow-xl hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                        >
                            {isSaving ? (
                                <div className="h-5 w-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            ) : (
                                <>✅ บันทึกข้อมูล</>
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default function AllCampaignsPage() {
    const [campaigns, setCampaigns] = useState<Campaign[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [platformFilter, setPlatformFilter] = useState<string>('all');
    const [statusFilter, setStatusFilter] = useState<string>('all');
    const [sortBy, setSortBy] = useState<'createdAt' | 'budget' | 'roi' | 'reach'>('createdAt');
    const [selectedCampaign, setSelectedCampaign] = useState<Campaign | null>(null);
    const [editingCampaign, setEditingCampaign] = useState<Campaign | null>(null);

    // Fetch campaigns
    useEffect(() => {
        const q = query(collection(db, COL.marketingCampaigns), orderBy("createdAt", "desc"));
        const unsubscribe = onSnapshot(q, (snapshot) => {
            const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Campaign));
            setCampaigns(data);
            setLoading(false);

            // Sync selected campaign if it's open
            if (selectedCampaign) {
                const updated = data.find(c => c.id === selectedCampaign.id);
                if (updated) setSelectedCampaign(updated);
            }
        });
        return () => unsubscribe();
    }, [selectedCampaign]);

    // Update campaign function
    const handleUpdateCampaign = async (id: string, data: any) => {
        const ref = doc(db, COL.marketingCampaigns, id);
        await updateDoc(ref, data);
    };

    // Filtered & Sorted campaigns
    const filteredCampaigns = useMemo(() => {
        let result = [...campaigns];

        // Search
        if (searchQuery) {
            result = result.filter(c =>
                c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                c.platform.toLowerCase().includes(searchQuery.toLowerCase())
            );
        }

        // Platform Filter
        if (platformFilter !== 'all') {
            result = result.filter(c => c.platform === platformFilter);
        }

        // Status Filter
        if (statusFilter !== 'all') {
            result = result.filter(c => c.status === statusFilter);
        }

        // Sort
        result.sort((a, b) => {
            if (sortBy === 'budget') return (b.budget || 0) - (a.budget || 0);
            if (sortBy === 'roi') return (b.roi || 0) - (a.roi || 0);
            if (sortBy === 'reach') return (b.reach || 0) - (a.reach || 0);
            // Default: createdAt
            const dateA = a.createdAt instanceof Timestamp ? a.createdAt.toMillis() : 0;
            const dateB = b.createdAt instanceof Timestamp ? b.createdAt.toMillis() : 0;
            return dateB - dateA;
        });

        return result;
    }, [campaigns, searchQuery, platformFilter, statusFilter, sortBy]);

    // Stats
    const stats = useMemo(() => ({
        total: campaigns.length,
        active: campaigns.filter(c => c.status === 'Active').length,
        totalBudget: campaigns.reduce((sum, c) => sum + (c.budget || 0), 0),
        totalRevenue: campaigns.reduce((sum, c) => sum + (c.revenue || 0), 0),
    }), [campaigns]);

    const handleDelete = async (id: string) => {
        if (confirm('ต้องการลบแคมเปญนี้หรือไม่?')) {
            await deleteDoc(doc(db, COL.marketingCampaigns, id));
        }
    };

    if (loading) {
        return (
            <AppLayout>
                <div className="h-screen flex items-center justify-center text-slate-500">
                    กำลังโหลดข้อมูลแคมเปญ...
                </div>
            </AppLayout>
        );
    }

    return (
        <AppLayout>
            <div className="space-y-6 pb-10">

                {/* Header */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <Link href="/marketing">
                            <button className="p-2 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors">
                                <ArrowLeft size={20} className="text-slate-600" />
                            </button>
                        </Link>
                        <div>
                            <h1 className="text-2xl font-bold text-slate-800">แคมเปญทั้งหมด</h1>
                            <p className="text-slate-500 text-sm mt-1">
                                {stats.total} แคมเปญ • {stats.active} กำลังใช้งาน • งบรวม {thb(stats.totalBudget)}
                            </p>
                        </div>
                    </div>

                    <Link href="/marketing">
                        <button className="px-4 py-2 bg-blue-600 text-white rounded-xl text-sm font-medium shadow-lg shadow-blue-200 hover:bg-blue-700 transition-all">
                            + สร้างแคมเปญใหม่
                        </button>
                    </Link>
                </div>

                {/* Filters */}
                <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100">
                    <div className="flex flex-wrap gap-4">
                        {/* Search */}
                        <div className="relative flex-1 min-w-[200px]">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                            <input
                                type="text"
                                placeholder="ค้นหาแคมเปญ..."
                                className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                        </div>

                        {/* Platform Filter */}
                        <select
                            className="px-4 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                            value={platformFilter}
                            onChange={(e) => setPlatformFilter(e.target.value)}
                        >
                            <option value="all">ทุกแพลตฟอร์ม</option>
                            <option value="Facebook">Facebook</option>
                            <option value="TikTok">TikTok</option>
                            <option value="LINE">LINE</option>
                            <option value="Other">อื่นๆ</option>
                        </select>

                        {/* Status Filter */}
                        <select
                            className="px-4 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                        >
                            <option value="all">ทุกสถานะ</option>
                            <option value="Active">Active</option>
                            <option value="Completed">Completed</option>
                            <option value="Paused">Paused</option>
                        </select>

                        {/* Sort */}
                        <select
                            className="px-4 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                            value={sortBy}
                            onChange={(e) => setSortBy(e.target.value as any)}
                        >
                            <option value="createdAt">เรียงตาม: ล่าสุด</option>
                            <option value="budget">เรียงตาม: งบประมาณ</option>
                            <option value="roi">เรียงตาม: ROI</option>
                            <option value="reach">เรียงตาม: การเข้าถึง</option>
                        </select>
                    </div>
                </div>

                {/* Campaigns Grid */}
                {filteredCampaigns.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {filteredCampaigns.map((campaign) => (
                            <CampaignCard
                                key={campaign.id}
                                campaign={campaign}
                                onView={() => setSelectedCampaign(campaign)}
                                onDelete={() => handleDelete(campaign.id)}
                            />
                        ))}
                    </div>
                ) : (
                    <div className="bg-white rounded-2xl p-12 text-center shadow-sm border border-slate-100">
                        <div className="text-6xl mb-4">📊</div>
                        <h3 className="text-lg font-bold text-slate-700 mb-2">ไม่พบแคมเปญ</h3>
                        <p className="text-slate-500 text-sm">
                            {searchQuery || platformFilter !== 'all' || statusFilter !== 'all'
                                ? 'ลองปรับตัวกรองใหม่'
                                : 'เริ่มสร้างแคมเปญแรกของคุณ'}
                        </p>
                    </div>
                )}

                {/* Detail Modal */}
                {selectedCampaign && (
                    <CampaignDetailModal
                        campaign={selectedCampaign}
                        onClose={() => setSelectedCampaign(null)}
                        onEdit={(c) => setEditingCampaign(c)}
                    />
                )}

                {/* Edit Modal */}
                {editingCampaign && (
                    <CampaignEditModal
                        campaign={editingCampaign}
                        onClose={() => setEditingCampaign(null)}
                        onSave={handleUpdateCampaign}
                    />
                )}
            </div>
        </AppLayout>
    );
}
