# 🔐 วิธีตั้งค่า Firestore Security Rules

## 📋 วิธีที่ 1: ตั้งค่าผ่าน Firebase Console (แนะนำ)

### ขั้นตอน:

1. **เปิด Firebase Console**
   - ไปที่ https://console.firebase.google.com
   - เลือกโปรเจกต์ของคุณ

2. **ไปที่ Firestore Database**
   - คลิกเมนูซ้าย → **Firestore Database**
   - คลิกแท็บ **"Rules"** (ด้านบน)

3. **คัดลอก Rules**
   - เปิดไฟล์ `firestore.rules` ในโปรเจกต์
   - คัดลอกเนื้อหาทั้งหมด (Ctrl+A, Ctrl+C)

4. **วาง Rules ใน Firebase Console**
   - ลบ Rules เดิมทั้งหมด
   - วาง Rules ใหม่ (Ctrl+V)
   - กด **"Publish"** (หรือ **"เผยแพร่"**)

5. **รอสักครู่**
   - Rules จะมีผลทันที (ไม่ต้อง restart server)

---

## 📋 วิธีที่ 2: ใช้ Rules แบบง่าย (สำหรับทดสอบ)

ถ้ายังไม่พร้อมใช้ Rules แบบเต็ม หรือต้องการทดสอบก่อน:

1. เปิดไฟล์ `firestore.rules.simple`
2. คัดลอกเนื้อหา
3. วางใน Firebase Console → Firestore → Rules
4. กด **"Publish"**

**หมายเหตุ:** Rules แบบง่ายจะอนุญาตให้ทุกคนที่ล็อกอินแล้วอ่าน/เขียนได้ทั้งหมด

---

## 🔍 ตรวจสอบ Rules

### วิธีตรวจสอบ:

1. **ทดสอบใน Firebase Console**
   - ไปที่ Firestore → Rules
   - กด **"Rules Playground"** (ด้านล่าง)
   - เลือก Collection และ Operation
   - ดูผลลัพธ์

2. **ทดสอบในแอป**
   - Login ด้วย User แต่ละ Team
   - ตรวจสอบว่าเข้าถึงข้อมูลได้ถูกต้อง
   - ตรวจสอบว่าแสดง Access Denied เมื่อไม่มีสิทธิ์

---

## ⚠️ ข้อควรระวัง

### 1. ต้องมี User Team ใน Firestore
Rules จะทำงานได้ต้องมี field `team` ใน document `kna_users/{userId}`:
```javascript
{
  uid: "user-id",
  team: "marketing", // หรือ "sales", "operations", "management"
  isActive: true
}
```

### 2. ถ้า User ยังไม่มี Team
- Rules จะไม่อนุญาตให้เข้าถึงข้อมูล
- ต้องตั้งค่า Team ให้ User ก่อน

### 3. Management มีสิทธิ์ทุกอย่าง
- Team "management" สามารถเข้าถึงทุก Collection ได้

---

## 🐛 แก้ไขปัญหา

### ปัญหา: Permission Denied
**สาเหตุ:**
- User ยังไม่มี Team
- Team ไม่ตรงกับ Rules
- Rules ยังไม่ได้ Publish

**แก้ไข:**
1. ตรวจสอบ User Team ใน Firestore: `kna_users/{userId}` → field `team`
2. ตรวจสอบว่า Rules ถูก Publish แล้ว
3. ใช้ Rules แบบง่ายก่อน (ถ้ายังไม่พร้อม)

### ปัญหา: Rules ไม่ทำงาน
**สาเหตุ:**
- Rules มี syntax error
- ยังไม่ได้ Publish

**แก้ไข:**
1. ตรวจสอบ syntax ใน Firebase Console (จะมี error แสดง)
2. แก้ไขและ Publish อีกครั้ง

---

## 📝 สรุป Rules ที่ใช้

### Marketing Team
- ✅ `kna_marketing_campaigns` - อ่าน/เขียน
- ✅ `kna_marketing_leads` - อ่าน/เขียน
- ✅ `kna_clinics` - อ่านอย่างเดียว
- ❌ `kna_orders` - เข้าถึงไม่ได้
- ❌ `kna_products` - เข้าถึงไม่ได้

### Sales Team
- ✅ `kna_orders` - อ่าน/เขียน
- ✅ `kna_clinics` - อ่าน/เขียน
- ❌ `kna_marketing_campaigns` - เข้าถึงไม่ได้
- ❌ `kna_products` - เข้าถึงไม่ได้

### Operations Team
- ✅ `kna_products` - อ่าน/เขียน
- ✅ `kna_warehouses` - อ่าน/เขียน
- ✅ `kna_stock_current` - อ่าน/เขียน
- ✅ `kna_stock_movements` - อ่าน/เขียน
- ✅ `kna_orders` - อ่าน/แก้ไข
- ❌ `kna_marketing_campaigns` - เข้าถึงไม่ได้

### Management Team
- ✅ **ทุก Collection** - อ่าน/เขียนได้ทั้งหมด

---

## ✅ Checklist

- [ ] เปิด Firebase Console
- [ ] ไปที่ Firestore Database → Rules
- [ ] คัดลอก Rules จาก `firestore.rules`
- [ ] วาง Rules ใน Firebase Console
- [ ] กด Publish
- [ ] ตรวจสอบว่า Rules ถูกต้อง (ไม่มี error)
- [ ] ทดสอบ Login ด้วย User แต่ละ Team
- [ ] ตรวจสอบว่าเข้าถึงข้อมูลได้ถูกต้อง

---

## 📞 หมายเหตุ

- Rules จะมีผลทันทีหลัง Publish
- ไม่ต้อง restart server
- ถ้ามีปัญหา ให้ใช้ Rules แบบง่ายก่อน (`firestore.rules.simple`)


