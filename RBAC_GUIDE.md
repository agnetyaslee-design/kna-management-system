# คู่มือการใช้งาน Role-Based Access Control (RBAC)

## 📋 สรุประบบ

ระบบ RBAC จะจำกัดสิทธิ์การเข้าถึงข้อมูลตาม **Team** ของผู้ใช้:
- **Marketing** - เข้าถึงข้อมูลการตลาด
- **Sales** - เข้าถึงข้อมูลการขายและออเดอร์
- **Operations** - เข้าถึงข้อมูลสต็อก
- **Management** - เข้าถึงทุกอย่าง

---

## 🔐 สิทธิ์ตาม Role

### Marketing Team
✅ **เข้าถึงได้:**
- Dashboard (ภาพรวม)
- Marketing (ดู, สร้าง, แก้ไข)
- Sales (ดูอย่างเดียว)
- Clinics (ดูอย่างเดียว)
- Reports (ดู)

❌ **เข้าถึงไม่ได้:**
- Stock Management
- Orders (สร้าง/แก้ไข)
- Team Management

### Sales Team
✅ **เข้าถึงได้:**
- Dashboard (ภาพรวม)
- Sales (ดู, แก้ไข)
- Orders (ดู, สร้าง, แก้ไข)
- Clinics (ดู, สร้าง, แก้ไข)
- Reports (ดู)

❌ **เข้าถึงไม่ได้:**
- Marketing (สร้าง/แก้ไข)
- Stock Management
- Team Management

### Operations Team
✅ **เข้าถึงได้:**
- Dashboard (ภาพรวม)
- Stock Management (ดู, แก้ไข)
- Orders (ดู, แก้ไข)
- Clinics (ดูอย่างเดียว)

❌ **เข้าถึงไม่ได้:**
- Marketing
- Sales (แก้ไข)
- Team Management
- Reports

### Management Team
✅ **เข้าถึงได้:**
- **ทุกอย่าง** (Full Access)
- Dashboard
- Marketing
- Sales
- Stock
- Orders
- Clinics
- Team Management
- Reports

---

## 🚀 วิธีตั้งค่า

### 1. ตั้งค่า User Team ใน Firestore

**วิธีที่ 1: ผ่านหน้า Team Management**
1. Login ด้วยบัญชี Management
2. ไปที่หน้า **Team** (👥 ทีมงาน)
3. เพิ่มพนักงานใหม่ หรือแก้ไขพนักงานที่มีอยู่
4. เลือก **Team** ที่ต้องการ (Marketing, Sales, Operations, Management)

**วิธีที่ 2: แก้ไขใน Firestore โดยตรง**
1. ไปที่ Firebase Console → Firestore Database
2. Collection: `kna_users`
3. Document: `{userId}` (UID ของผู้ใช้)
4. เพิ่ม/แก้ไข Field:
   - `team`: "marketing" | "sales" | "operations" | "management"
   - `isActive`: true

### 2. ตั้งค่า Firestore Security Rules

1. ไปที่ Firebase Console → Firestore Database → แท็บ **"Rules"**
2. เปิดไฟล์ `FIRESTORE_RULES_RBAC.md` ในโปรเจกต์
3. คัดลอก Rules และวางใน Firebase Console
4. กด **"Publish"**

**หมายเหตุ:** ถ้ายังไม่พร้อมใช้ Rules แบบเต็ม ให้ใช้ Rules แบบง่ายก่อน:
```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if request.auth != null;
    }
  }
}
```

---

## 📱 การใช้งาน

### เมื่อ Login เข้ามา
1. ระบบจะดึงข้อมูล Team จาก Firestore (`kna_users/{userId}`)
2. เมนู Navigation จะแสดงเฉพาะหน้าที่มีสิทธิ์เข้าถึง
3. ถ้าพยายามเข้าหน้าที่ไม่มีสิทธิ์ จะแสดงหน้า "Access Denied"

### ตัวอย่างการทำงาน

**Marketing User:**
- ✅ เห็นเมนู: Dashboard, Marketing, Sales (ดู), Clinics (ดู), Reports
- ❌ ไม่เห็นเมนู: Stock, Orders (สร้าง), Team

**Sales User:**
- ✅ เห็นเมนู: Dashboard, Sales, Orders, Clinics, Reports
- ❌ ไม่เห็นเมนู: Marketing, Stock, Team

**Operations User:**
- ✅ เห็นเมนู: Dashboard, Stock, Orders (ดู), Clinics (ดู)
- ❌ ไม่เห็นเมนู: Marketing, Sales, Team, Reports

---

## 🔧 การแก้ไขปัญหา

### ปัญหา: ไม่เห็นเมนูบางหน้า
**สาเหตุ:** User ยังไม่มี Team หรือ Team ไม่ถูกต้อง

**แก้ไข:**
1. ตรวจสอบใน Firestore: `kna_users/{userId}` → field `team`
2. ตั้งค่า Team ให้ถูกต้อง
3. Refresh หน้าเว็บ

### ปัญหา: แสดง "Access Denied"
**สาเหตุ:** User ไม่มีสิทธิ์เข้าถึงหน้านั้น

**แก้ไข:**
1. ตรวจสอบ Team ของ User
2. ตรวจสอบสิทธิ์ใน `src/lib/permissions.ts`
3. ถ้าต้องการให้เข้าถึงได้ ให้เปลี่ยน Team หรือเพิ่มสิทธิ์

### ปัญหา: Firestore Permission Denied
**สาเหตุ:** Firestore Rules ไม่อนุญาต

**แก้ไข:**
1. ตรวจสอบ Firestore Rules ใน Firebase Console
2. ตรวจสอบว่า User มี Team ถูกต้อง
3. ใช้ Rules จาก `FIRESTORE_RULES_RBAC.md`

---

## 📝 ไฟล์ที่เกี่ยวข้อง

1. **`src/lib/permissions.ts`** - กำหนดสิทธิ์ตาม Role
2. **`src/lib/usePermissions.ts`** - Hook สำหรับตรวจสอบสิทธิ์
3. **`src/lib/useAuth.ts`** - Hook สำหรับ Authentication
4. **`src/components/AppLayout.tsx`** - Layout ที่แสดงเมนูตามสิทธิ์
5. **`src/components/AccessDenied.tsx`** - หน้าแสดงเมื่อไม่มีสิทธิ์
6. **`FIRESTORE_RULES_RBAC.md`** - Firestore Security Rules

---

## 🎯 การเพิ่มสิทธิ์ใหม่

ถ้าต้องการเพิ่มสิทธิ์ใหม่:

1. **เพิ่ม Permission ใน `permissions.ts`:**
```typescript
export type Permission = 
  | "dashboard.view"
  | "new.feature.view"  // เพิ่มใหม่
  | "new.feature.edit"; // เพิ่มใหม่
```

2. **เพิ่มสิทธิ์ใน ROLE_PERMISSIONS:**
```typescript
export const ROLE_PERMISSIONS: RolePermissions = {
  marketing: [
    "dashboard.view",
    "new.feature.view", // เพิ่มใหม่
    // ...
  ],
  // ...
};
```

3. **ใช้ใน Component:**
```typescript
const { hasPermission } = usePermissions();

if (!hasPermission("new.feature.view")) {
  return <AccessDenied />;
}
```

---

## ✅ Checklist สำหรับการใช้งาน

- [ ] ตั้งค่า Team ให้ทุก User ใน Firestore
- [ ] ตั้งค่า Firestore Security Rules
- [ ] ทดสอบ Login ด้วย User แต่ละ Team
- [ ] ตรวจสอบว่าเมนูแสดงถูกต้อง
- [ ] ตรวจสอบว่าแต่ละหน้าแสดง Access Denied เมื่อไม่มีสิทธิ์
- [ ] ทดสอบการเข้าถึงข้อมูลใน Firestore

---

## 📞 ติดต่อ

ถ้ามีปัญหาหรือคำถามเกี่ยวกับระบบ RBAC:
1. ตรวจสอบไฟล์ `RBAC_GUIDE.md` นี้
2. ตรวจสอบ Firestore Rules
3. ตรวจสอบ Console Logs ใน Browser


