# คำสั่งรันระบบ Stock Management – KNA

## ขั้นตอนการรัน

### 1. เปิด Terminal/PowerShell และเข้าไปที่โฟลเดอร์โปรเจกต์
```powershell
cd "C:\Users\eliya\OneDrive\Desktop\8n8\Stock Management – KNA"
```

### 2. ตรวจสอบว่าติดตั้ง dependencies แล้วหรือยัง
```powershell
# ถ้ายังไม่ติดตั้ง ให้รัน:
npm install
```

### 3. ตั้งค่า Environment Variables (ถ้ายังไม่มี .env.local)
```powershell
# คัดลอกไฟล์ env.example เป็น .env.local
Copy-Item env.example .env.local

# จากนั้นแก้ไข .env.local และกรอกค่า Firebase Config ให้ครบ
```

### 4. รันระบบในโหมด Development
```powershell
npm run dev
```

### 5. เปิดเบราว์เซอร์ไปที่:
```
http://localhost:3001
```

---

## คำสั่งแบบรวม (รันทีเดียวทั้งหมด)

### สำหรับ PowerShell:
```powershell
cd "C:\Users\eliya\OneDrive\Desktop\8n8\Stock Management – KNA"; if (-not (Test-Path node_modules)) { npm install }; npm run dev
```

### หรือแยกเป็นคำสั่งทีละขั้น:
```powershell
# 1. เข้าโฟลเดอร์
cd "C:\Users\eliya\OneDrive\Desktop\8n8\Stock Management – KNA"

# 2. ติดตั้ง dependencies (ถ้ายังไม่ติดตั้ง)
npm install

# 3. รันระบบ
npm run dev
```

---

## คำสั่งอื่นๆ ที่มีประโยชน์

### Build สำหรับ Production
```powershell
npm run build
npm start
```

### ตรวจสอบ Lint
```powershell
npm run lint
```

---

## หมายเหตุสำคัญ

⚠️ **ต้องตั้งค่า Firebase ก่อนรัน:**
1. สร้างไฟล์ `.env.local` จาก `env.example`
2. กรอกค่า Firebase Config ทั้งหมด:
   - `NEXT_PUBLIC_FIREBASE_API_KEY`
   - `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
   - `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
   - `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
   - `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
   - `NEXT_PUBLIC_FIREBASE_APP_ID`

3. เปิด Firebase Authentication → เปิด Provider: Google
4. เปิด Cloud Firestore (Native mode)
5. ตั้งค่า Firestore Rules (ดูใน README.md)



