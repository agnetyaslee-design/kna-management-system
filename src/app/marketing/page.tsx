"use client";

import React from 'react';
import { AppLayout } from "@/components/AppLayout"; // ดึง Layout หลักมาใช้
import { 
  Users, 
  MessageSquare, 
  ShoppingCart, 
  DollarSign, 
  Percent, 
  ArrowRight, 
  AlertCircle, 
  TrendingDown,
  MapPin
} from 'lucide-react';

// ต้องมีคำว่า default หลัง export เสมอ
export default function MarketingPage() {
  const kpis = [
    { label: 'Total Reach', value: '1,240,000', icon: Users, color: 'bg-blue-50 text-blue-600' },
    { label: 'Total Leads', value: '8,420', icon: MessageSquare, color: 'bg-purple-50 text-purple-600' },
    { label: 'Orders from Marketing', value: '452', icon: ShoppingCart, color: 'bg-green-50 text-green-600' },
    { label: 'Revenue from Marketing', value: '฿3,450,000', icon: DollarSign, color: 'bg-yellow-50 text-yellow-600' },
    { label: 'Conversion Rate', value: '5.37%', icon: Percent, color: 'bg-pink-50 text-pink-600' },
  ];

  return (
    <AppLayout>
      <div className="space-y-8">
        {/* Greeting Section */}
        <div>
          <h1 className="text-2xl font-bold text-slate-800">🎯 Marketing Dashboard</h1>
          <p className="text-slate-500">ภาพรวมประสิทธิภาพการตลาดวันนี้</p>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
          {kpis.map((kpi, idx) => (
            <div key={idx} className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100">
              <div className={`w-10 h-10 ${kpi.color} rounded-xl flex items-center justify-center mb-3`}>
                <kpi.icon size={20} />
              </div>
              <p className="text-sm text-slate-500 mb-1">{kpi.label}</p>
              <h3 className="text-xl font-bold text-slate-800">{kpi.value}</h3>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Funnel Visualization */}
          <div className="lg:col-span-2 bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
            <h3 className="text-lg font-semibold mb-6">Marketing Funnel</h3>
            <div className="space-y-6">
              {[
                { label: 'Reach', value: '1,240,000', width: 'w-full', color: 'bg-blue-400', conv: '2.4%' },
                { label: 'Click', value: '29,760', width: 'w-3/4', color: 'bg-blue-500', conv: '28.3%' },
                { label: 'Inquiry', value: '8,420', width: 'w-1/2', color: 'bg-blue-600', conv: '5.4%' },
                { label: 'Order', value: '452', width: 'w-1/4', color: 'bg-blue-700', conv: '-' },
              ].map((step, i) => (
                <div key={i}>
                  <div className="flex justify-between mb-1">
                    <span className="text-sm font-bold">{step.label}</span>
                    <span className="text-sm font-semibold">{step.value}</span>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="flex-1 h-8 bg-slate-100 rounded-lg overflow-hidden">
                      <div className={`h-full ${step.color} ${step.width} rounded-lg`}></div>
                    </div>
                    <div className="w-16 text-right text-xs font-bold text-blue-600">
                      {step.conv !== '-' ? `↓ ${step.conv}` : ''}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Insights */}
          <div className="space-y-4">
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
              <h3 className="text-lg font-semibold mb-4">Insights</h3>
              <div className="space-y-4">
                <div className="flex gap-3 p-4 bg-yellow-50 rounded-xl">
                  <AlertCircle className="text-yellow-600 shrink-0" size={20} />
                  <p className="text-xs text-yellow-800 font-medium">แคมเปญ Vitamin 2024 มีค่าใช้จ่ายสูงแต่ Conversion ต่ำ</p>
                </div>
                <div className="flex gap-3 p-4 bg-red-50 rounded-xl">
                  <TrendingDown className="text-red-600 shrink-0" size={20} />
                  <p className="text-xs text-red-800 font-medium">ยอด Inquiry จาก LINE ลดลง 12% ในช่วง 2 วันที่ผ่านมา</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}