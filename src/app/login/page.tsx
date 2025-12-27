"use client";

import { signInWithPopup } from "firebase/auth";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { auth, googleProvider } from "@/lib/firebase";
import { useAuth } from "@/lib/useAuth";
import { upsertKnaUser } from "@/lib/stockService";

export default function LoginPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && user) router.replace("/dashboard");
  }, [loading, user, router]);

  const onLogin = async () => {
    setError(null);
    setWorking(true);
    try {
      const res = await signInWithPopup(auth, googleProvider);
      await upsertKnaUser(res.user);
      router.replace("/dashboard");
    } catch (e: any) {
      setError(e?.message || "เข้าสู่ระบบไม่สำเร็จ");
    } finally {
      setWorking(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-xl border bg-white p-6 shadow-sm">
        <div className="mb-4">
          <h1 className="text-xl font-semibold">Stock Management – KNA</h1>
          <p className="text-sm text-slate-600">เข้าสู่ระบบด้วย Google เพื่อใช้งาน</p>
        </div>

        {error ? (
          <div className="mb-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        ) : null}

        <button
          onClick={onLogin}
          disabled={working}
          className="w-full rounded-md bg-slate-900 px-4 py-2.5 text-white disabled:opacity-60"
        >
          {working ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบด้วย Google"}
        </button>

        <p className="mt-4 text-xs text-slate-500">
          หมายเหตุ: ต้องเปิดใช้ Google Sign-In ใน Firebase Authentication และตั้งค่า Firestore Rules
        </p>
      </div>
    </main>
  );
}




