"use client";

import React, { useEffect, useState, useMemo } from 'react';
import Link from "next/link";
import { collection, addDoc, onSnapshot, query, orderBy, serverTimestamp, Timestamp } from 'firebase/firestore';
import { db } from "@/lib/firebase";
import { COL } from "@/lib/collections";
import { seedCampaigns, type Campaign } from "@/lib/marketingService";
import { subscribeToMarketingStats, type MarketingStats, formatNumber } from "@/lib/marketingStatsService";
import { AppLayout } from "@/components/AppLayout";
import { AccessDenied } from "@/components/AccessDenied";
import { usePermissions } from "@/lib/usePermissions";
import {
  Users,
  MessageSquare,
  ShoppingCart,
  TrendingUp,
  TrendingDown,
  Target,
  Megaphone,
  Calendar,
  MoreHorizontal,
  Palette,
  X,
  Plus
} from 'lucide-react';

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

// --- Components ---

function KPICard({ title, value, trend, trendValue, icon: Icon, color }: any) {
  const isPositive = trend === 'up';

  return (
    <div className="relative overflow-hidden rounded-2xl bg-white p-6 shadow-sm border border-slate-100 transition-all hover:shadow-md">
      <div className="flex justify-between items-start">
        <div>
          <p className="text-sm font-medium text-slate-500 mb-1">{title}</p>
          <h3 className="text-3xl font-bold text-slate-800 tracking-tight">{value}</h3>
        </div>
        <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${color} bg-opacity-10`}>
          <Icon className={color.replace('bg-', 'text-')} size={24} />
        </div>
      </div>

      <div className="mt-4 flex items-center gap-2">
        <div className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold ${isPositive ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
          }`}>
          {isPositive ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
          <span>{trendValue}</span>
        </div>
        <span className="text-xs text-slate-400">เทียบกับค่าเฉลี่ย</span>
      </div>
    </div>
  );
}

function CampaignRow({ campaign }: { campaign: Campaign }) {
  return (
    <div className="group flex items-center justify-between p-4 hover:bg-slate-50 rounded-xl transition-colors border-b border-slate-50 last:border-0">
      <div className="flex items-center gap-4">
        <div className={`h-10 w-10 rounded-full flex items-center justify-center text-white font-bold text-xs ${campaign.platform === 'Facebook' ? 'bg-blue-600' :
          campaign.platform === 'TikTok' ? 'bg-black' :
            campaign.platform === 'LINE' ? 'bg-green-500' : 'bg-gray-500'
          }`}>
          {campaign.platform === 'Facebook' ? 'FB' : campaign.platform === 'TikTok' ? 'TT' : campaign.platform === 'LINE' ? 'LN' : 'Ot'}
        </div>
        <div>
          <div className="font-semibold text-slate-800">{campaign.name}</div>
          <div className="text-xs text-slate-500">{campaign.platform} • ROI {campaign.roi}x</div>
        </div>
      </div>

      <div className="hidden sm:flex items-center gap-6">
        <div className="text-right">
          <div className="text-xs text-slate-400">งบประมาณ</div>
          <div className="font-medium text-slate-700">{thb(campaign.budget)}</div>
        </div>
        <div className="text-right">
          <div className="text-xs text-slate-400">การเข้าถึง</div>
          <div className="font-medium text-slate-700">{num(campaign.reach)}</div>
        </div>
        <div className={`px-3 py-1 rounded-full text-xs font-semibold ${campaign.status === 'Active' ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-600'
          }`}>
          {campaign.status}
        </div>
        <button className="text-slate-300 hover:text-slate-600">
          <MoreHorizontal size={20} />
        </button>
      </div>
    </div>
  );
}

export default function MarketingPage() {
  const { can, loading: permLoading } = usePermissions();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [marketingStats, setMarketingStats] = useState<MarketingStats | null>(null);

  // States ใหม่สำหรับฟีเจอร์ที่เพิ่มเข้ามา
  const [showModal, setShowModal] = useState(false);
  const [dateFilter, setDateFilter] = useState<'all' | 'month'>('all');

  // Form State
  const [newCampaign, setNewCampaign] = useState({
    name: '', platform: 'Facebook', budget: ''
  });

  // Subscribe to real-time marketing stats
  useEffect(() => {
    const unsubscribe = subscribeToMarketingStats(setMarketingStats);
    return () => unsubscribe();
  }, []);

  // 1. ดึงข้อมูลจาก Firestore
  useEffect(() => {
    const q = query(collection(db, COL.marketingCampaigns), orderBy("createdAt", "desc"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Campaign));
      setCampaigns(data);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // 2. กรองและคำนวณยอดรวม (Stats)
  const stats = useMemo(() => {
    // Logic การกรองข้อมูล
    const filteredCampaigns = campaigns.filter(c => {
      if (dateFilter === 'all') return true;
      // กรองเฉพาะเดือนปัจจุบัน (สมมติใช้ createdAt หรือ mock data)
      // *หมายเหตุ: ข้อมูลตัวอย่างอาจไม่มีวันที่จริง ระบบจะโชว์ทั้งหมดถ้าไม่มี timestamp
      if (!c.createdAt) return true;
      const date = c.createdAt instanceof Timestamp ? c.createdAt.toDate() : new Date();
      const now = new Date();
      return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
    });

    const totalReach = filteredCampaigns.reduce((sum, c) => sum + (c.reach || 0), 0);
    const totalClicks = filteredCampaigns.reduce((sum, c) => sum + (c.clicks || 0), 0);
    const totalLeads = filteredCampaigns.reduce((sum, c) => sum + (c.leads || 0), 0);
    const totalOrders = filteredCampaigns.reduce((sum, c) => sum + (c.orders || 0), 0);
    const totalRevenue = filteredCampaigns.reduce((sum, c) => sum + (c.revenue || 0), 0);

    const ctr = totalReach > 0 ? (totalClicks / totalReach) * 100 : 0;
    const leadConv = totalClicks > 0 ? (totalLeads / totalClicks) * 100 : 0;
    const saleConv = totalLeads > 0 ? (totalOrders / totalLeads) * 100 : 0;
    const overallConv = totalReach > 0 ? (totalOrders / totalReach) * 100 : 0;

    return { totalReach, totalClicks, totalLeads, totalOrders, totalRevenue, ctr, leadConv, saleConv, overallConv };
  }, [campaigns, dateFilter]);

  // ฟังก์ชันสร้างแคมเปญใหม่
  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCampaign.name || !newCampaign.budget) return;

    await addDoc(collection(db, COL.marketingCampaigns), {
      name: newCampaign.name,
      platform: newCampaign.platform,
      budget: Number(newCampaign.budget),
      status: 'Active',
      reach: 0, clicks: 0, leads: 0, orders: 0, revenue: 0, roi: 0,
      createdAt: serverTimestamp()
    });

    setShowModal(false);
    setNewCampaign({ name: '', platform: 'Facebook', budget: '' });
  };

  const handleSeedData = async () => {
    if (confirm("ต้องการเพิ่มข้อมูลตัวอย่างลง Database หรือไม่?")) {
      await seedCampaigns();
    }
  };

  // Permission check - ต้องมีสิทธิ์ marketing.view
  if (!permLoading && !can("marketing", "read")) {
    return <AccessDenied message="คุณไม่มีสิทธิ์เข้าถึงหน้า Marketing" />;
  }

  if (loading || permLoading) {
    return (
      <AppLayout>
        <div className="h-screen flex items-center justify-center text-slate-500">
          กำลังโหลดข้อมูลการตลาด...
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6 pb-10">

        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
              <Target className="text-blue-600" /> Marketing Intelligence
            </h1>
            <p className="text-slate-500 text-sm mt-1">วิเคราะห์ประสิทธิภาพแคมเปญจริงจาก Database</p>
          </div>

          <div className="flex gap-3">
            {campaigns.length === 0 && can("marketing", "create") && (
              <button
                onClick={handleSeedData}
                className="px-4 py-2 bg-slate-100 text-slate-600 rounded-xl text-sm font-medium hover:bg-slate-200"
              >
                + เติมข้อมูลตัวอย่าง
              </button>
            )}

            {/* บอร์ดกราฟิก - เฉพาะ Marketing/Management ที่มีสิทธิ์แก้ไข */}
            {can("marketing", "update") && (
              <Link href="/design">
                <button className="flex items-center gap-2 px-4 py-2 bg-white border border-purple-200 text-purple-700 rounded-xl text-sm font-medium shadow-sm hover:bg-purple-50 transition-all">
                  <Palette size={16} />
                  <span>บอร์ดกราฟิก</span>
                </button>
              </Link>
            )}

            {/* ปุ่มกรองวันที่ (ทำงานแล้ว) */}
            <button
              onClick={() => setDateFilter(dateFilter === 'all' ? 'month' : 'all')}
              className={`flex items-center gap-2 px-4 py-2 border rounded-xl text-sm font-medium shadow-sm transition-all ${dateFilter === 'month'
                ? 'bg-blue-50 border-blue-200 text-blue-700'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
            >
              <Calendar size={16} />
              <span>{dateFilter === 'month' ? 'เดือนนี้ (Active)' : 'ทั้งหมด'}</span>
            </button>

            {/* ปุ่มสร้างแคมเปญ (ทำงานแล้ว) */}
            {can("marketing", "create") && (
              <button
                onClick={() => setShowModal(true)}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-xl text-sm font-medium shadow-lg shadow-blue-200 hover:bg-blue-700 transition-all hover:scale-[1.02]"
              >
                <Megaphone size={16} />
                <span>สร้างแคมเปญ</span>
              </button>
            )}
          </div>
        </div>

        {/* Modal สร้างแคมเปญ */}
        {showModal && can("marketing", "create") && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
            <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-6 animate-in fade-in zoom-in duration-200">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-bold text-slate-800">🚀 สร้างแคมเปญใหม่</h3>
                <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600">
                  <X size={20} />
                </button>
              </div>
              <form onSubmit={handleCreateCampaign} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">ชื่อแคมเปญ</label>
                  <input
                    type="text"
                    required
                    className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="เช่น โปรโมชั่นสิ้นปี 2024"
                    value={newCampaign.name}
                    onChange={e => setNewCampaign({ ...newCampaign, name: e.target.value })}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">แพลตฟอร์ม</label>
                    <select
                      className="w-full px-4 py-2 rounded-xl border border-slate-200"
                      value={newCampaign.platform}
                      onChange={e => setNewCampaign({ ...newCampaign, platform: e.target.value })}
                    >
                      <option value="Facebook">Facebook</option>
                      <option value="TikTok">TikTok</option>
                      <option value="LINE">LINE</option>
                      <option value="Other">อื่นๆ</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">งบประมาณ (บาท)</label>
                    <input
                      type="number"
                      required
                      className="w-full px-4 py-2 rounded-xl border border-slate-200"
                      placeholder="0.00"
                      value={newCampaign.budget}
                      onChange={e => setNewCampaign({ ...newCampaign, budget: e.target.value })}
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full py-3 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 mt-2"
                >
                  บันทึกแคมเปญ
                </button>
              </form>
            </div>
          </div>
        )}

        {/* KPI Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <KPICard
            title="Total Reach"
            value={formatNumber(marketingStats?.totalReach ?? stats.totalReach)}
            trend={(marketingStats?.trends?.reach ?? 0) >= 0 ? "up" : "down"}
            trendValue={`${(marketingStats?.trends?.reach ?? 0) >= 0 ? "+" : ""}${marketingStats?.trends?.reach ?? 0}%`}
            icon={Users}
            color="bg-blue-500 text-blue-500"
          />
          <KPICard
            title="Inquiries (Leads)"
            value={formatNumber(marketingStats?.totalLeads ?? stats.totalLeads)}
            trend={(marketingStats?.trends?.leads ?? 0) >= 0 ? "up" : "down"}
            trendValue={`${(marketingStats?.trends?.leads ?? 0) >= 0 ? "+" : ""}${marketingStats?.trends?.leads ?? 0}%`}
            icon={MessageSquare}
            color="bg-purple-500 text-purple-500"
          />
          <KPICard
            title="Conversion Rate"
            value={`${(marketingStats?.conversionRate ?? stats.overallConv).toFixed(2)}%`}
            trend={(marketingStats?.trends?.orders ?? 0) >= 0 ? "up" : "down"}
            trendValue={`${(marketingStats?.trends?.orders ?? 0) >= 0 ? "+" : ""}${marketingStats?.trends?.orders ?? 0}%`}
            icon={Target}
            color="bg-rose-500 text-rose-500"
          />
          <KPICard
            title="Revenue (MKT)"
            value={formatNumber(marketingStats?.totalRevenue ?? stats.totalRevenue)}
            trend={(marketingStats?.trends?.revenue ?? 0) >= 0 ? "up" : "down"}
            trendValue={`${(marketingStats?.trends?.revenue ?? 0) >= 0 ? "+" : ""}${marketingStats?.trends?.revenue ?? 0}%`}
            icon={ShoppingCart}
            color="bg-emerald-500 text-emerald-500"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

          {/* Main Chart / Funnel Section */}
          <div className="lg:col-span-2 bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-bold text-lg text-slate-800">Conversion Funnel</h3>
              <button className="text-sm text-blue-600 font-medium hover:underline">ดูรายงานละเอียด</button>
            </div>

            <div className="space-y-6 relative">
              {[
                { label: 'Total Reach', value: num(stats.totalReach), sub: 'Impressions', pct: '100%', color: 'from-blue-500 to-blue-400' },
                { label: 'Engaged / Clicks', value: num(stats.totalClicks), sub: `${stats.ctr.toFixed(1)}% CTR`, pct: '65%', color: 'from-indigo-500 to-indigo-400' },
                { label: 'Inquiries (Leads)', value: num(stats.totalLeads), sub: `${stats.leadConv.toFixed(1)}% Conv.`, pct: '40%', color: 'from-purple-500 to-purple-400' },
                { label: 'Orders (Sales)', value: num(stats.totalOrders), sub: `${stats.saleConv.toFixed(1)}% Close`, pct: '20%', color: 'from-emerald-500 to-emerald-400' },
              ].map((step, idx) => (
                <div key={idx} className="relative z-10">
                  <div className="flex justify-between text-sm mb-2">
                    <span className="font-semibold text-slate-700">{step.label}</span>
                    <span className="font-bold text-slate-900">{step.value}</span>
                  </div>
                  <div className="h-10 w-full bg-slate-50 rounded-xl overflow-hidden relative group">
                    <div
                      className={`h-full rounded-xl bg-gradient-to-r ${step.color} shadow-sm transition-all duration-1000 group-hover:brightness-110`}
                      style={{ width: step.pct }}
                    >
                      <div className="h-full w-full flex items-center justify-end px-3">
                        <span className="text-white text-xs font-bold drop-shadow-md opacity-0 group-hover:opacity-100 transition-opacity">
                          {step.sub}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
              <div className="absolute top-4 left-6 bottom-4 w-0.5 bg-slate-100 -z-0 hidden md:block" />
            </div>

            {/* AI Insight Box */}
            <div className="mt-8 bg-gradient-to-r from-amber-50 to-orange-50 rounded-xl p-4 border border-amber-100 flex gap-4">
              <div className="bg-white p-2 rounded-full h-fit shadow-sm text-2xl">💡</div>
              <div>
                <h4 className="font-bold text-amber-800 text-sm mb-1">AI Recommendation</h4>
                <p className="text-sm text-amber-700 leading-relaxed">
                  ROI รวมของคุณอยู่ที่ <span className="font-bold">
                    {stats.totalRevenue > 0
                      ? (stats.totalRevenue / campaigns.reduce((s, c) => s + c.budget, 1)).toFixed(1)
                      : 0}x
                  </span> แนะนำให้เพิ่มงบประมาณในช่องทางที่มี Conversion สูงสุด เพื่อเร่งยอดขาย
                </p>
              </div>
            </div>
          </div>

          {/* Active Campaigns List */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 flex flex-col h-full">
            <h3 className="font-bold text-lg text-slate-800 mb-4">Active Campaigns ({campaigns.length})</h3>
            <div className="flex-1 overflow-y-auto pr-2 space-y-2 max-h-[400px]">
              {campaigns.length > 0 ? (
                campaigns.map((campaign) => (
                  <CampaignRow key={campaign.id} campaign={campaign} />
                ))
              ) : (
                <div className="text-center text-slate-400 py-10">
                  <p>ยังไม่มีแคมเปญ</p>
                  <p className="text-xs mt-2">กด "เติมข้อมูลตัวอย่าง" หรือ "สร้างแคมเปญ"</p>
                </div>
              )}
            </div>

            <Link href="/marketing/campaigns">
              <button className="mt-4 w-full py-3 rounded-xl border border-dashed border-slate-300 text-slate-500 text-sm font-medium hover:bg-slate-50 hover:border-slate-400 transition-all flex items-center justify-center gap-2">
                <Target size={16} /> ดูแคมเปญทั้งหมด
              </button>
            </Link>
          </div>

        </div>
      </div>
    </AppLayout>
  );
}
