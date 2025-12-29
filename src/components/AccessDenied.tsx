"use client";

import Link from "next/link";
import { AppLayout } from "./AppLayout";

export function AccessDenied({ message }: { message?: string }) {
  return (
    <AppLayout>
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="text-6xl mb-4">🔒</div>
          <h1 className="text-2xl font-bold text-slate-800 mb-2">ไม่มีสิทธิ์เข้าถึง</h1>
          <p className="text-slate-600 mb-6">
            {message || "คุณไม่มีสิทธิ์เข้าถึงหน้านี้ กรุณาติดต่อผู้ดูแลระบบ"}
          </p>
          <Link
            href="/dashboard"
            className="inline-block rounded-xl bg-blue-600 px-6 py-3 font-medium text-white shadow-lg shadow-blue-200 hover:bg-blue-700 transition-all"
          >
            กลับไปหน้า Dashboard
          </Link>
        </div>
      </div>
    </AppLayout>
  );
}


