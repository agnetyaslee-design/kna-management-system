// src/app/layout.tsx
import type { Metadata } from "next";
// 1. เพิ่มการ import font
import { Kanit } from "next/font/google"; 
import "./globals.css";

// 2. ตั้งค่า Font (เลือกน้ำหนักที่ต้องการ)
const kanit = Kanit({ 
  subsets: ["thai", "latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-kanit",
});

export const metadata: Metadata = {
  title: "Stock Management – KNA",
  description: "ระบบจัดการสต็อกและธุรกิจ",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th">
      {/* 3. เรียกใช้ className ของ font */}
      <body className={kanit.className}>{children}</body>
    </html>
  );
}




