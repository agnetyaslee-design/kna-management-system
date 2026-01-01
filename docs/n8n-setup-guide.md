# 📚 n8n Workflow Setup Guide - CEO Content Studio

คู่มือสร้าง n8n Workflow สำหรับ CEO Content Studio พร้อม Google Sheets

---

## 📝 Step 1: สร้าง Google Sheets

1. ไปที่ [Google Sheets](https://sheets.google.com)
2. สร้าง Spreadsheet ใหม่ชื่อ **`CEO_Content_Studio`**
3. **Sheet แรก** ตั้งชื่อ `contents`
4. ใส่ **Header Row (Row 1)** ดังนี้:

```
A1: id
B1: persona
C1: objective
D1: platforms
E1: tone_calm
F1: tone_safe
G1: input_text
H1: hook_calm
I1: hook_sharp
J1: hook_insight
K1: core_main
L1: core_support
M1: core_standpoint
N1: output_script
O1: output_caption
P1: output_cta
Q1: status
R1: created_at
S1: updated_at
```

5. **Copy Spreadsheet ID** จาก URL:
   - URL: `https://docs.google.com/spreadsheets/d/[SPREADSHEET_ID]/edit`
   - เก็บ `SPREADSHEET_ID` ไว้ใช้ใน n8n

---

## 🔐 Step 2: เชื่อม Google Sheets กับ n8n

1. ไปที่ n8n → **Settings** → **Credentials**
2. กด **Add Credential** → เลือก **Google Sheets OAuth2 API**
3. Login ด้วย Google Account ที่มี Sheets
4. ให้สิทธิ์ n8n เข้าถึง Google Sheets
5. ตั้งชื่อ credential: `Google Sheets - CEO Studio`

---

## 🔄 Step 3: สร้าง Workflow - Save Content

### Workflow 1: `CEO-Content-Save`

**Nodes ที่ต้องสร้าง:**

```
[Webhook] → [Set UUID] → [Google Sheets: Append] → [Respond to Webhook]
```

### Node 1: Webhook
- **HTTP Method**: POST
- **Path**: `ceo-content-save`
- **Response Mode**: Respond to Webhook Node
- **Copy Webhook URL** (ใช้ใน Frontend)

### Node 2: Set (สร้าง UUID)
- **Mode**: Manual Mapping
- **Fields**:
  ```
  id = {{ $now.toMillis() }}-{{ $randomInt(1000, 9999) }}
  created_at = {{ $now.toISO() }}
  updated_at = {{ $now.toISO() }}
  ```

### Node 3: Google Sheets - Append Row
- **Credential**: Google Sheets - CEO Studio
- **Spreadsheet ID**: [ใส่ ID จาก Step 1]
- **Sheet Name**: contents
- **Mapping Mode**: Define Below
- **Columns to Send**:
  ```
  id: {{ $json.id }}
  persona: {{ $('Webhook').item.json.body.persona }}
  objective: {{ $('Webhook').item.json.body.objective }}
  platforms: {{ $('Webhook').item.json.body.platforms }}
  tone_calm: {{ $('Webhook').item.json.body.tone_calm }}
  tone_safe: {{ $('Webhook').item.json.body.tone_safe }}
  input_text: {{ $('Webhook').item.json.body.input_text }}
  hook_calm: {{ $('Webhook').item.json.body.hook_calm }}
  hook_sharp: {{ $('Webhook').item.json.body.hook_sharp }}
  hook_insight: {{ $('Webhook').item.json.body.hook_insight }}
  core_main: {{ $('Webhook').item.json.body.core_main }}
  core_support: {{ $('Webhook').item.json.body.core_support }}
  core_standpoint: {{ $('Webhook').item.json.body.core_standpoint }}
  output_script: {{ $('Webhook').item.json.body.output_script }}
  output_caption: {{ $('Webhook').item.json.body.output_caption }}
  output_cta: {{ $('Webhook').item.json.body.output_cta }}
  status: {{ $('Webhook').item.json.body.status }}
  created_at: {{ $json.created_at }}
  updated_at: {{ $json.updated_at }}
  ```

### Node 4: Respond to Webhook
- **Response Code**: 200
- **Response Body**:
  ```json
  {
    "success": true,
    "id": "{{ $('Set').item.json.id }}",
    "message": "Content saved successfully"
  }
  ```

---

## 📖 Step 4: สร้าง Workflow - List Contents

### Workflow 2: `CEO-Content-List`

**Nodes:**
```
[Webhook] → [Google Sheets: Read] → [Respond to Webhook]
```

### Node 1: Webhook
- **HTTP Method**: GET
- **Path**: `ceo-content-list`

### Node 2: Google Sheets - Read Rows
- **Credential**: Google Sheets - CEO Studio
- **Spreadsheet ID**: [ใส่ ID]
- **Sheet Name**: contents
- **Options**: Return All

### Node 3: Respond to Webhook
- **Response Body**:
  ```json
  {
    "success": true,
    "data": {{ $json }}
  }
  ```

---

## 🔍 Step 5: สร้าง Workflow - Load Content by ID

### Workflow 3: `CEO-Content-Load`

**Nodes:**
```
[Webhook] → [Google Sheets: Read] → [Filter by ID] → [Respond to Webhook]
```

### Node 1: Webhook
- **HTTP Method**: GET
- **Path**: `ceo-content-load`
- **Query Parameters**: Receive `id`

### Node 2: Google Sheets - Read Rows
- **Spreadsheet ID**: [ใส่ ID]
- **Sheet Name**: contents

### Node 3: IF (Filter)
- **Conditions**:
  ```
  {{ $json.id }} equals {{ $('Webhook').item.json.query.id }}
  ```

### Node 4: Respond to Webhook
- **Response Body**:
  ```json
  {
    "success": true,
    "data": {{ $json }}
  }
  ```

---

## ✏️ Step 6: สร้าง Workflow - Update Content

### Workflow 4: `CEO-Content-Update`

**Nodes:**
```
[Webhook] → [Google Sheets: Update] → [Respond to Webhook]
```

### Node 1: Webhook
- **HTTP Method**: PUT
- **Path**: `ceo-content-update`

### Node 2: Google Sheets - Update Row
- **Operation**: Update
- **Spreadsheet ID**: [ใส่ ID]
- **Sheet Name**: contents
- **Key Column**: id
- **Key Value**: {{ $json.body.id }}
- **Update**: ทุก field ที่ต้องการอัพเดท

---

## 🔗 Webhook URLs ที่จะได้

หลังสร้างเสร็จ จด URL ไว้:

| Workflow | URL Pattern |
|----------|-------------|
| Save | `https://[your-n8n]/webhook/ceo-content-save` |
| List | `https://[your-n8n]/webhook/ceo-content-list` |
| Load | `https://[your-n8n]/webhook/ceo-content-load?id=xxx` |
| Update | `https://[your-n8n]/webhook/ceo-content-update` |

---

## ⚠️ Important Notes

1. **Activate Workflows**: อย่าลืมกด **Active** ที่มุมขวาบนของแต่ละ workflow
2. **Test Mode**: ใช้ **Test URL** ก่อน แล้วค่อยเปลี่ยนเป็น **Production URL**
3. **CORS**: ถ้า frontend เรียกไม่ได้ ให้เพิ่ม CORS headers ใน Respond node

---

## 📱 แจ้งผมเมื่อทำเสร็จ

เมื่อสร้าง workflow เสร็จแล้ว ส่ง **Webhook URLs** มาให้ผม แล้วผมจะอัพเดท Frontend ให้เชื่อมต่อได้เลยครับ!
