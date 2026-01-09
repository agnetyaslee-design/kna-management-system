/**
 * AI Content Generation Service
 * เชื่อมต่อกับ n8n webhook สำหรับสร้าง content ด้วย AI (Gemini/OpenAI)
 */

const N8N_AI_ENDPOINT = process.env.NEXT_PUBLIC_N8N_AI_GENERATE || 'http://localhost:5678/webhook/CEO-AI-Generate';

// =====================================
// Types
// =====================================

export interface GenerateContentRequest {
    input_text: string;
    persona: 'visionary' | 'strategic' | 'market';
    objective: 'thought_leadership' | 'market_opinion' | 'internal_vision' | 'brand_positioning';
    platforms: string;
    tone_calm: number;
    tone_safe: number;
}

export interface GeneratedHooks {
    calm: string;
    sharp: string;
    insight: string;
}

export interface GeneratedCoreMessage {
    main: string;
    support: string;
    standpoint: string;
}

export interface GeneratedOutput {
    script_30s: string;
    script_60s: string;
    caption: string;
    cta_soft: string;
    cta_authority: string;
}

export interface GeneratedContent {
    hooks: GeneratedHooks;
    coreMessage: GeneratedCoreMessage;
    output: GeneratedOutput;
    confidence: number;
}

export interface AIResponse {
    success: boolean;
    data?: GeneratedContent;
    error?: string;
}

// =====================================
// Prompt Builder
// =====================================

function buildPrompt(request: GenerateContentRequest): string {
    const personaDescriptions = {
        visionary: 'CEO ที่มองการณ์ไกล สร้างแรงบันดาลใจ พูดถึงอนาคตและความเป็นไปได้',
        strategic: 'CEO ที่วิเคราะห์ลึก ตัดสินใจแม่นยำ ใช้ข้อมูลและเหตุผลสนับสนุน',
        market: 'CEO ที่เข้าใจตลาด รู้ทันเทรนด์ พูดถึง insights และโอกาสทางธุรกิจ'
    };

    const objectiveDescriptions = {
        thought_leadership: 'สร้างภาพลักษณ์ผู้นำทางความคิด แสดงวิสัยทัศน์และความเชี่ยวชาญ',
        market_opinion: 'แสดงความเห็นเกี่ยวกับสถานการณ์ตลาด เทรนด์ หรือการเปลี่ยนแปลงในอุตสาหกรรม',
        internal_vision: 'สื่อสารวิสัยทัศน์ภายในองค์กร สร้างแรงจูงใจให้ทีม',
        brand_positioning: 'ตอกย้ำตำแหน่งแบรนด์ สร้างการจดจำและความแตกต่าง'
    };

    const toneDescription = request.tone_calm > 50
        ? 'โทนคมชัด ตรงไปตรงมา กระตุ้นความสนใจ'
        : 'โทนสงบ น่าเชื่อถือ มีความลึกซึ้ง';

    const riskDescription = request.tone_safe > 50
        ? 'กล้าแสดงจุดยืนที่ชัดเจน มีความเสี่ยงเล็กน้อย'
        : 'เน้นความปลอดภัย ไม่ก่อให้เกิดความขัดแย้ง';

    return `คุณคือ AI ผู้ช่วยสร้าง Content สำหรับ CEO ของบริษัท K.N.A. Inter Pharma

## บริบท
- บุคลิก CEO: ${personaDescriptions[request.persona]}
- เป้าหมาย Content: ${objectiveDescriptions[request.objective]}
- แพลตฟอร์ม: ${request.platforms}
- โทนเสียง: ${toneDescription}
- ระดับความกล้า: ${riskDescription}

## ข้อความต้นทาง
"${request.input_text}"

## สิ่งที่ต้องสร้าง
สร้าง Content ในรูปแบบ JSON ที่มีโครงสร้างดังนี้:

{
  "hooks": {
    "calm": "Hook แบบสงบ น่าสนใจ ดึงดูดความสนใจอย่างมืออาชีพ",
    "sharp": "Hook แบบคม กระตุ้น สร้าง impact ทันที",
    "insight": "Hook แบบ insight ใช้ข้อมูลหรือสถิติที่น่าสนใจ"
  },
  "coreMessage": {
    "main": "ข้อความหลักที่ต้องการสื่อ",
    "support": "เหตุผลสนับสนุนหรือหลักฐาน",
    "standpoint": "จุดยืนของ CEO/บริษัท"
  },
  "output": {
    "script_30s": "สคริปต์สำหรับวิดีโอ 30 วินาที",
    "script_60s": "สคริปต์สำหรับวิดีโอ 60 วินาที",
    "caption": "Caption สำหรับโพสต์ พร้อม hashtags",
    "cta_soft": "Call-to-action แบบนุ่มนวล เชิญชวน",
    "cta_authority": "Call-to-action แบบผู้นำ แสดงความเชี่ยวชาญ"
  },
  "confidence": 85
}

## กฎสำคัญ
1. ห้ามใช้ภาษาขายของโดยตรง (No Sales Pitch)
2. ห้าม Overclaim หรือพูดเกินจริง
3. หลีกเลี่ยงความขัดแย้งหรือ Drama
4. ใช้ภาษาที่เป็นธรรมชาติ เหมือน CEO พูดจริง
5. ตอบเป็น JSON เท่านั้น ไม่ต้องมีคำอธิบายเพิ่ม`;
}

// =====================================
// API Functions
// =====================================

/**
 * สร้าง Content ด้วย AI ผ่าน n8n
 */
export async function generateContent(request: GenerateContentRequest): Promise<AIResponse> {
    try {
        const prompt = buildPrompt(request);

        const response = await fetch(N8N_AI_ENDPOINT, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                prompt,
                ...request,
                timestamp: new Date().toISOString(),
            }),
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const result = await response.json();

        // Parse the AI response
        let content: GeneratedContent;

        if (typeof result === 'string') {
            // Try to parse JSON from string
            const jsonMatch = result.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                content = JSON.parse(jsonMatch[0]);
            } else {
                throw new Error('Invalid AI response format');
            }
        } else if (result.content) {
            content = result.content;
        } else if (result.hooks && result.coreMessage && result.output) {
            content = result;
        } else if (result.data) {
            content = result.data;
        } else {
            // Try to extract from nested response
            const text = result.response || result.text || result.output || JSON.stringify(result);
            const jsonMatch = text.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                content = JSON.parse(jsonMatch[0]);
            } else {
                throw new Error('Could not parse AI response');
            }
        }

        // Validate required fields
        if (!content.hooks || !content.coreMessage || !content.output) {
            throw new Error('Missing required fields in AI response');
        }

        return { success: true, data: content };
    } catch (error) {
        console.error('Error generating content:', error);
        return {
            success: false,
            error: error instanceof Error ? error.message : 'Unknown error occurred'
        };
    }
}

// =====================================
// Fallback: Local Generation (Mock)
// =====================================

/**
 * สร้าง Content แบบ Mock สำหรับกรณี n8n ไม่พร้อม
 */
export function generateContentMock(request: GenerateContentRequest): GeneratedContent {
    const { input_text, persona, tone_calm } = request;
    const isSharp = tone_calm > 50;

    return {
        hooks: {
            calm: `"${input_text.slice(0, 30)}..." — นี่คือสิ่งที่ผู้นำยุคใหม่ต้องเข้าใจ`,
            sharp: isSharp
                ? `${input_text} — ใครไม่เข้าใจ จะถูกทิ้งไว้ข้างหลัง`
                : `${input_text} — มาเรียนรู้ไปด้วยกัน`,
            insight: `92% ของ CEO ระดับโลกเห็นด้วยว่า: "${input_text.slice(0, 40)}..."`
        },
        coreMessage: {
            main: input_text,
            support: 'ข้อมูลจากการวิจัยล่าสุดยืนยันว่าทิศทางนี้ถูกต้อง',
            standpoint: `K.N.A. เชื่อมั่นใน${persona === 'visionary' ? 'นวัตกรรม' : persona === 'strategic' ? 'กลยุทธ์' : 'ข้อมูล'}เป็นตัวขับเคลื่อน`
        },
        output: {
            script_30s: `[0-5s] Hook: "${input_text.slice(0, 30)}..."
[5-20s] Core: อธิบายความสำคัญและผลกระทบ
[20-30s] CTA: ติดตามเพื่อ insights เพิ่มเติม`,
            script_60s: `[0-10s] Hook ดึงดูดความสนใจ
[10-40s] เนื้อหาหลักพร้อมตัวอย่าง
[40-50s] สรุปประเด็นสำคัญ
[50-60s] Call-to-action`,
            caption: `💡 ${input_text}\n\n${persona === 'visionary' ? '🔮' : persona === 'strategic' ? '♟️' : '📊'} นี่คือสิ่งที่ผมเรียนรู้จากประสบการณ์ 20 ปี\n\n#Leadership #Business #CEO #KNA`,
            cta_soft: 'คุณคิดอย่างไร? มาแลกเปลี่ยนความเห็นกัน 👇',
            cta_authority: 'ติดตามผมเพื่อ insights ธุรกิจทุกสัปดาห์ 🚀'
        },
        confidence: 75
    };
}
