# Firestore Security Rules สำหรับ Role-Based Access Control (RBAC)

## โครงสร้าง Collections ที่ใช้:
- `/kna_users/{userId}` - ข้อมูลผู้ใช้ (team, role, permissions)
- `/kna_products/{productId}` - สินค้า
- `/kna_orders/{orderId}` - ออเดอร์
- `/kna_clinics/{clinicId}` - คลินิก
- `/kna_marketing_campaigns/{campaignId}` - แคมเปญการตลาด
- `/kna_marketing_leads/{leadId}` - Leads
- และอื่นๆ

## Security Rules (Production-Ready with RBAC):

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    
    // Helper Functions
    function isSignedIn() {
      return request.auth != null;
    }
    
    function getUserTeam() {
      return get(/databases/$(database)/documents/kna_users/$(request.auth.uid)).data.team;
    }
    
    function hasTeam(team) {
      return isSignedIn() && getUserTeam() == team;
    }
    
    function isManagement() {
      return hasTeam('management');
    }
    
    //-------------------------------------------------------------------------
    // Users Collection
    //-------------------------------------------------------------------------
    match /kna_users/{userId} {
      // อ่าน: อ่านได้เฉพาะตัวเอง หรือ management
      allow get: if isSignedIn() && (request.auth.uid == userId || isManagement());
      
      // List: management เท่านั้น
      allow list: if isManagement();
      
      // สร้าง: สร้างได้เฉพาะตัวเอง (ตอนล็อกอินครั้งแรก)
      allow create: if isSignedIn() && request.auth.uid == userId;
      
      // อัปเดต: อัปเดตได้เฉพาะตัวเอง หรือ management
      allow update: if isSignedIn() && (request.auth.uid == userId || isManagement());
      
      // ลบ: management เท่านั้น
      allow delete: if isManagement();
    }
    
    //-------------------------------------------------------------------------
    // Marketing Collections
    //-------------------------------------------------------------------------
    match /kna_marketing_campaigns/{campaignId} {
      // อ่าน: marketing, management
      allow read: if isSignedIn() && (hasTeam('marketing') || isManagement());
      
      // เขียน: marketing, management
      allow write: if isSignedIn() && (hasTeam('marketing') || isManagement());
    }
    
    match /kna_marketing_leads/{leadId} {
      // อ่าน: marketing, management
      allow read: if isSignedIn() && (hasTeam('marketing') || isManagement());
      
      // เขียน: marketing, management
      allow write: if isSignedIn() && (hasTeam('marketing') || isManagement());
    }
    
    //-------------------------------------------------------------------------
    // Sales & Orders Collections
    //-------------------------------------------------------------------------
    match /kna_orders/{orderId} {
      // อ่าน: sales, operations, management
      allow read: if isSignedIn() && (hasTeam('sales') || hasTeam('operations') || isManagement());
      
      // เขียน: sales, management
      allow write: if isSignedIn() && (hasTeam('sales') || isManagement());
    }
    
    //-------------------------------------------------------------------------
    // Clinics Collection
    //-------------------------------------------------------------------------
    match /kna_clinics/{clinicId} {
      // อ่าน: marketing, sales, operations, management
      allow read: if isSignedIn() && (
        hasTeam('marketing') || 
        hasTeam('sales') || 
        hasTeam('operations') || 
        isManagement()
      );
      
      // เขียน: sales, management
      allow write: if isSignedIn() && (hasTeam('sales') || isManagement());
    }
    
    //-------------------------------------------------------------------------
    // Stock Collections
    //-------------------------------------------------------------------------
    match /kna_products/{productId} {
      // อ่าน: operations, management
      allow read: if isSignedIn() && (hasTeam('operations') || isManagement());
      
      // เขียน: operations, management
      allow write: if isSignedIn() && (hasTeam('operations') || isManagement());
    }
    
    match /kna_warehouses/{warehouseId} {
      // อ่าน: operations, management
      allow read: if isSignedIn() && (hasTeam('operations') || isManagement());
      
      // เขียน: operations, management
      allow write: if isSignedIn() && (hasTeam('operations') || isManagement());
    }
    
    match /kna_stock_current/{stockId} {
      // อ่าน: operations, management
      allow read: if isSignedIn() && (hasTeam('operations') || isManagement());
      
      // เขียน: operations, management
      allow write: if isSignedIn() && (hasTeam('operations') || isManagement());
    }
    
    match /kna_stock_movements/{movementId} {
      // อ่าน: operations, management
      allow read: if isSignedIn() && (hasTeam('operations') || isManagement());
      
      // เขียน: operations, management
      allow write: if isSignedIn() && (hasTeam('operations') || isManagement());
    }
    
    //-------------------------------------------------------------------------
    // Team Collection (Management only)
    //-------------------------------------------------------------------------
    match /kna_teams/{teamId} {
      allow read, write: if isManagement();
    }
    
    //-------------------------------------------------------------------------
    // Settings Collection (Management only)
    //-------------------------------------------------------------------------
    match /kna_settings/{settingId} {
      allow read, write: if isManagement();
    }
  }
}
```

## วิธีตั้งค่า:

1. ไปที่ Firebase Console → Firestore Database → แท็บ **"Rules"**
2. วางโค้ด Rules ด้านบน
3. กด **"Publish"**

## หมายเหตุ:

- Rules จะมีผลทันทีหลัง Publish (ไม่ต้อง restart server)
- ต้องแน่ใจว่า user มี field `team` ใน document `/kna_users/{userId}`
- Management มีสิทธิ์เข้าถึงทุกอย่าง
- ถ้ายังไม่มี team ให้ใช้ Rules แบบง่ายก่อน (ดูด้านล่าง)

## Rules แบบง่าย (สำหรับทดสอบ):

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      // อนุญาตให้อ่าน/เขียนได้ถ้าล็อกอินแล้ว
      allow read, write: if request.auth != null;
    }
  }
}
```

## การตั้งค่า User Team:

1. ไปที่หน้า Team Management
2. เพิ่มพนักงานและเลือก Team (Marketing, Sales, Operations, Management)
3. หรือแก้ไขใน Firestore โดยตรง:
   - Collection: `kna_users`
   - Document: `{userId}`
   - Field: `team` = "marketing" | "sales" | "operations" | "management"


