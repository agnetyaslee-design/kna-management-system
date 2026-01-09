/**
 * CEO Content Studio Service
 * เชื่อมต่อกับ n8n webhooks เพื่อบันทึก/โหลด Content
 */

// =====================================
// ⚠️ ใส่ n8n Webhook URLs ที่นี่
// =====================================
const N8N_ENDPOINTS = {
    save: process.env.NEXT_PUBLIC_N8N_CEO_SAVE || 'http://localhost:5678/webhook/ceo-content-save',
    list: process.env.NEXT_PUBLIC_N8N_CEO_LIST || 'http://localhost:5678/webhook/ceo-content-list',
    load: process.env.NEXT_PUBLIC_N8N_CEO_LOAD || 'http://localhost:5678/webhook/ceo-content-load',
    update: process.env.NEXT_PUBLIC_N8N_CEO_UPDATE || 'http://localhost:5678/webhook/ceo-content-update',
}

// =====================================
// Types
// =====================================
export interface CEOContent {
    id?: string;
    persona: 'visionary' | 'strategic' | 'market';
    objective: 'thought_leadership' | 'market_opinion' | 'internal_vision' | 'brand_positioning';
    platforms: string; // comma-separated
    tone_calm: number;
    tone_safe: number;
    input_text: string;
    hook_calm?: string;
    hook_sharp?: string;
    hook_insight?: string;
    core_main?: string;
    core_support?: string;
    core_standpoint?: string;
    output_script?: string;
    output_caption?: string;
    output_cta?: string;
    status: 'draft' | 'refined' | 'approved' | 'scheduled';
    created_at?: string;
    updated_at?: string;
}

export interface APIResponse<T = unknown> {
    success: boolean;
    data?: T;
    id?: string;
    message?: string;
    error?: string;
}

// =====================================
// API Functions
// =====================================

/**
 * บันทึก Content ใหม่
 */
export async function saveContent(content: CEOContent): Promise<APIResponse<{ id: string }>> {
    try {
        const response = await fetch(N8N_ENDPOINTS.save, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(content),
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();
        return { success: true, id: data.id, message: 'Content saved successfully' };
    } catch (error) {
        console.error('Error saving content:', error);
        return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
}

/**
 * ดึงรายการ Content ทั้งหมด
 */
export async function listContents(): Promise<APIResponse<CEOContent[]>> {
    try {
        const response = await fetch(N8N_ENDPOINTS.list, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
            },
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const result = await response.json();
        // n8n อาจส่งกลับมาเป็น array โดยตรง หรือ wrapped ใน object
        const data = Array.isArray(result) ? result : (result.data || []);
        return { success: true, data };
    } catch (error) {
        console.error('Error listing contents:', error);
        return { success: false, error: error instanceof Error ? error.message : 'Unknown error', data: [] };
    }
}

/**
 * โหลด Content ตาม ID
 */
export async function loadContent(id: string): Promise<APIResponse<CEOContent>> {
    try {
        const response = await fetch(`${N8N_ENDPOINTS.load}?id=${encodeURIComponent(id)}`, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
            },
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const result = await response.json();
        const data = Array.isArray(result) ? result[0] : (result.data || result);
        return { success: true, data };
    } catch (error) {
        console.error('Error loading content:', error);
        return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
}

/**
 * อัพเดท Content
 */
export async function updateContent(id: string, updates: Partial<CEOContent>): Promise<APIResponse> {
    try {
        const response = await fetch(N8N_ENDPOINTS.update, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ id, ...updates, updated_at: new Date().toISOString() }),
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        return { success: true, message: 'Content updated successfully' };
    } catch (error) {
        console.error('Error updating content:', error);
        return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
}

/**
 * ลบ Content (เปลี่ยน status เป็น deleted)
 */
export async function deleteContent(id: string): Promise<APIResponse> {
    return updateContent(id, { status: 'draft' }); // หรือสร้าง status 'deleted' แยก
}

// =====================================
// Helper Functions
// =====================================

/**
 * แปลง platforms array เป็น comma-separated string
 */
export function platformsToString<T extends string>(platforms: Set<T> | T[]): string {
    const arr = platforms instanceof Set ? Array.from(platforms) : platforms;
    return arr.join(',');
}

/**
 * แปลง comma-separated string เป็น Set
 */
export function stringToPlatforms<T extends string>(str: string): Set<T> {
    if (!str) return new Set<T>();
    const items = str.split(',').map(s => s.trim()).filter(Boolean) as T[];
    return new Set<T>(items);
}

/**
 * สร้าง Content object จาก form state
 */
export function createContentFromState(state: {
    persona: string;
    objective: string;
    platforms: Set<string>;
    toneCalm: number;
    toneSafe: number;
    inputText: string;
    approvalStatus: string;
    hooks?: { calm: string; sharp: string; insight: string };
    coreMessage?: { main: string; support: string; standpoint: string };
    output?: { script: string; caption: string; cta: string };
}): CEOContent {
    return {
        persona: state.persona as CEOContent['persona'],
        objective: state.objective as CEOContent['objective'],
        platforms: platformsToString(state.platforms),
        tone_calm: state.toneCalm,
        tone_safe: state.toneSafe,
        input_text: state.inputText,
        hook_calm: state.hooks?.calm || '',
        hook_sharp: state.hooks?.sharp || '',
        hook_insight: state.hooks?.insight || '',
        core_main: state.coreMessage?.main || '',
        core_support: state.coreMessage?.support || '',
        core_standpoint: state.coreMessage?.standpoint || '',
        output_script: state.output?.script || '',
        output_caption: state.output?.caption || '',
        output_cta: state.output?.cta || '',
        status: state.approvalStatus as CEOContent['status'],
    };
}
