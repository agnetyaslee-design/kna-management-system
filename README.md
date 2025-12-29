## Stock Management – KNA (Firebase/Firestore)

ระบบจัดการสต็อกแบบ “เริ่มง่าย ใช้จริงได้” โดยโฟกัส:

- รู้ว่า **ของอะไร / มีอยู่กี่ชิ้น / อยู่ที่ไหน**
- รู้ว่า **ใครรับเข้า / ใครเบิก / เมื่อไหร่**
- เตือน **ของใกล้หมด** (อิง `minStock`)
- สรุป **มูลค่าสต็อกรวม** + รายงานเบื้องต้นบน Dashboard

> โปรเจกต์นี้ถูกแยกไว้ในโฟลเดอร์ `Stock Management – KNA/` ตามที่ต้องการ (ไม่ต้องพึ่ง n8n ตอนนี้)

---

## วิธีรัน (Local)

1) ตั้งค่า Environment

- คัดลอก `env.example` ไปเป็น `.env.local`
- กรอกค่า Firebase ให้ครบ:
  - `NEXT_PUBLIC_FIREBASE_*`

2) ตั้งค่า Firebase

- เปิด **Firebase Authentication** → เปิด Provider: **Google**
- เปิด **Cloud Firestore** (โหมด Native)

3) Firestore Rules (สำหรับเริ่มทดสอบเร็ว)

> แนะนำเฉพาะ Dev/Test ก่อน — Production ควรทำ Role-based ให้เข้มขึ้น

```txt
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if request.auth != null;
    }
  }
}
```

4) ติดตั้งและรัน

```bash
cd "Stock Management – KNA"
npm install
npm run dev
```

จากนั้นเปิด `http://localhost:3001`

---

## โครงสร้างข้อมูล (Firestore Collections)

เพื่อไม่ชนกับระบบเดิม จะใช้ prefix `kna_...`

### `kna_products/{productCode}`

- `code` (string)
- `name` (string)
- `category` (string)
- `unit` (string)
- `costPrice` (number)
- `minStock` (number) — ถ้า `0` = ไม่ตั้งจุดเตือน
- `isActive` (boolean)
- `createdAt`, `updatedAt`

### `kna_warehouses/{warehouseId}`

- `name` (string)
- `location` (string)
- `isActive` (boolean)
- `createdAt`, `updatedAt`

### `kna_stock_current/{warehouseId}__{productId}`

สต็อก “ปัจจุบัน” ต่อคลัง/สินค้า (อัปเดตด้วย transaction ตอนบันทึก movement)

- `warehouseId` (string)
- `productId` (string)
- `quantity` (number)
- `updatedAt`

### `kna_stock_movements/{movementId}`

- `productId` (string)
- `warehouseId` (string)
- `type` (`IN` | `OUT` | `ADJUST`)
- `quantity` (number)
- `reference` (string)
- `note` (string)
- `createdAt`
- `createdBy` `{ uid, displayName, email }`

### `kna_users/{uid}`

- `role` (string) — ตอนนี้ default เป็น `"staff"` (ยังไม่ enforce ผ่าน rules)
- `displayName`, `email`, `photoURL`
- `createdAt`, `updatedAt`

---

## Logic สำคัญ

- **OUT**: ถ้าสต็อกไม่พอ → ปฏิเสธ (error: “สต็อกไม่พอ”)
- **ADJUST**: เป็น “delta”
  - ใส่ `+5` = เพิ่ม 5
  - ใส่ `-3` = ลด 3

---

## วิธีใช้งาน (แนะนำลำดับ)

1) Login ด้วย Google
2) ไปแท็บ “ข้อมูลหลัก” → เพิ่มคลังอย่างน้อย 1 ที่ (เช่น “คลังหลัก”)
3) เพิ่มสินค้า + ตั้ง `minStock` เฉพาะตัวที่ต้องการเตือน
4) ไปแท็บ “รับเข้า/เบิก/ปรับ” → บันทึก IN/OUT/ADJUST
5) ดูภาพรวม/ของใกล้หมด/มูลค่าสต็อก ในแท็บ “ภาพรวม”





