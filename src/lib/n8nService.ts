/**
 * n8n Webhook Service
 * Service สำหรับเชื่อมต่อกับ n8n workflow ผ่าน webhook
 */

const N8N_WEBHOOK_URL = process.env.NEXT_PUBLIC_N8N_WEBHOOK_URL || 'http://localhost:5678/webhook/tas11222';
const TIMEOUT_MS = 30000; // 30 seconds timeout

export interface N8nChatRequest {
    message: string;
    userId?: string;
    context?: Record<string, unknown>;
}

export interface N8nChatResponse {
    response: string;
    error?: string;
}

/**
 * ส่งข้อความไปยัง n8n webhook และรับ response กลับ
 */
export async function sendMessageToN8n(request: N8nChatRequest): Promise<N8nChatResponse> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);

    try {
        const response = await fetch(N8N_WEBHOOK_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                message: request.message,
                userId: request.userId,
                context: request.context,
                timestamp: new Date().toISOString(),
            }),
            signal: controller.signal,
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
            console.error('❌ n8n HTTP Error:', response.status, response.statusText);
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();
        console.log('📥 n8n Response:', data);

        // รองรับหลาย format ของ response จาก n8n
        // n8n อาจส่งกลับมาเป็น { response: "..." } หรือ { Response: "..." } หรือ { output: "..." } หรือ string
        let responseText = '';
        if (typeof data === 'string') {
            responseText = data;
            console.log('✅ Parsed as string:', responseText);
        } else if (data.Response) {
            // n8n ส่งเป็น { "Response": "..." } (ตัวพิมพ์ใหญ่)
            responseText = data.Response;
            console.log('✅ Parsed from data.Response:', responseText);
        } else if (data.response) {
            responseText = data.response;
            console.log('✅ Parsed from data.response:', responseText);
        } else if (data.output) {
            responseText = data.output;
            console.log('✅ Parsed from data.output:', responseText);
        } else if (data.message) {
            responseText = data.message;
            console.log('✅ Parsed from data.message:', responseText);
        } else if (data.text) {
            responseText = data.text;
            console.log('✅ Parsed from data.text:', responseText);
        } else {
            responseText = JSON.stringify(data);
            console.log('⚠️ Parsed as JSON string:', responseText);
        }

        console.log('📤 Final response:', responseText);
        return { response: responseText };
    } catch (error) {
        clearTimeout(timeoutId);

        if (error instanceof Error) {
            if (error.name === 'AbortError') {
                return {
                    response: '',
                    error: 'หมดเวลาการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง',
                };
            }
            return {
                response: '',
                error: `ไม่สามารถเชื่อมต่อกับ AI ได้: ${error.message}`,
            };
        }

        return {
            response: '',
            error: 'เกิดข้อผิดพลาดที่ไม่ทราบสาเหตุ',
        };
    }
}

/**
 * ตรวจสอบสถานะการเชื่อมต่อกับ n8n
 */
export async function checkN8nConnection(): Promise<boolean> {
    try {
        const response = await fetch(N8N_WEBHOOK_URL, {
            method: 'GET',
            signal: AbortSignal.timeout(5000),
        });
        return response.ok;
    } catch {
        return false;
    }
}
