/**
 * Asset Library Service
 * เชื่อมต่อกับ n8n webhooks เพื่อจัดการ Assets และ Projects
 */

// =====================================
// n8n Webhook URLs
// =====================================
const N8N_ENDPOINTS = {
    assetList: process.env.NEXT_PUBLIC_N8N_ASSET_LIST || 'http://localhost:5678/webhook/asset-list',
    assetUpload: process.env.NEXT_PUBLIC_N8N_ASSET_UPLOAD || 'http://localhost:5678/webhook/asset-upload',
    assetDelete: process.env.NEXT_PUBLIC_N8N_ASSET_DELETE || 'http://localhost:5678/webhook/asset-delete',
    projectList: process.env.NEXT_PUBLIC_N8N_PROJECT_LIST || 'http://localhost:5678/webhook/project-list',
};

// =====================================
// Types
// =====================================
export interface Asset {
    id: string;
    name: string;
    type: 'image' | 'video' | 'document' | 'audio' | 'other';
    url: string;
    thumbnailUrl?: string;
    size: number;
    mimeType: string;
    projectId?: string;
    tags: string[];
    uploadedAt: string;
    uploadedBy?: string;
}

export interface Project {
    id: string;
    name: string;
    description?: string;
    color?: string;
    assetCount: number;
    createdAt: string;
    updatedAt?: string;
}

export interface APIResponse<T = unknown> {
    success: boolean;
    data?: T;
    message?: string;
    error?: string;
}

// =====================================
// Asset Functions
// =====================================

/**
 * ดึงรายการ Assets ทั้งหมด
 */
export async function listAssets(projectId?: string): Promise<APIResponse<Asset[]>> {
    try {
        const url = projectId
            ? `${N8N_ENDPOINTS.assetList}?projectId=${encodeURIComponent(projectId)}`
            : N8N_ENDPOINTS.assetList;

        const response = await fetch(url, {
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

        // Transform data from Google Sheets format to Asset format
        const assets: Asset[] = data.map((item: Record<string, unknown>) => ({
            id: String(item.id || item.row_number || ''),
            name: String(item.name || item.fileName || ''),
            type: detectAssetType(String(item.mimeType || '')),
            url: String(item.url || item.webViewLink || ''),
            thumbnailUrl: String(item.thumbnailUrl || item.thumbnailLink || ''),
            size: Number(item.size || 0),
            mimeType: String(item.mimeType || ''),
            projectId: String(item.projectId || ''),
            tags: parseTagsFromString(String(item.tags || '')),
            uploadedAt: String(item.uploadedAt || item.createdTime || new Date().toISOString()),
            uploadedBy: String(item.uploadedBy || ''),
        }));

        return { success: true, data: assets };
    } catch (error) {
        console.error('Error listing assets:', error);
        return { success: false, error: error instanceof Error ? error.message : 'Unknown error', data: [] };
    }
}

/**
 * อัพโหลด Asset ใหม่
 */
export async function uploadAsset(file: File, metadata: {
    projectId?: string;
    tags?: string[];
    uploadedBy?: string;
}): Promise<APIResponse<Asset>> {
    try {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('name', file.name);
        formData.append('mimeType', file.type);
        formData.append('size', String(file.size));
        if (metadata.projectId) formData.append('projectId', metadata.projectId);
        if (metadata.tags?.length) formData.append('tags', metadata.tags.join(','));
        if (metadata.uploadedBy) formData.append('uploadedBy', metadata.uploadedBy);

        const response = await fetch(N8N_ENDPOINTS.assetUpload, {
            method: 'POST',
            body: formData,
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const result = await response.json();
        return { success: true, data: result.data || result, message: 'Asset uploaded successfully' };
    } catch (error) {
        console.error('Error uploading asset:', error);
        return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
}

/**
 * ลบ Asset
 */
export async function deleteAsset(assetId: string): Promise<APIResponse> {
    try {
        const response = await fetch(N8N_ENDPOINTS.assetDelete, {
            method: 'DELETE',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ id: assetId }),
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        return { success: true, message: 'Asset deleted successfully' };
    } catch (error) {
        console.error('Error deleting asset:', error);
        return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
}

// =====================================
// Project Functions
// =====================================

/**
 * ดึงรายการ Projects ทั้งหมด
 */
export async function listProjects(): Promise<APIResponse<Project[]>> {
    try {
        const response = await fetch(N8N_ENDPOINTS.projectList, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
            },
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const result = await response.json();
        const data = Array.isArray(result) ? result : (result.data || []);

        // Transform data from Google Sheets format to Project format
        const projects: Project[] = data.map((item: Record<string, unknown>) => ({
            id: String(item.id || item.row_number || ''),
            name: String(item.name || item.projectName || ''),
            description: String(item.description || ''),
            color: String(item.color || '#3B82F6'),
            assetCount: Number(item.assetCount || 0),
            createdAt: String(item.createdAt || new Date().toISOString()),
            updatedAt: String(item.updatedAt || ''),
        }));

        return { success: true, data: projects };
    } catch (error) {
        console.error('Error listing projects:', error);
        return { success: false, error: error instanceof Error ? error.message : 'Unknown error', data: [] };
    }
}

// =====================================
// Helper Functions
// =====================================

/**
 * Detect asset type from MIME type
 */
function detectAssetType(mimeType: string): Asset['type'] {
    if (!mimeType) return 'other';
    if (mimeType.startsWith('image/')) return 'image';
    if (mimeType.startsWith('video/')) return 'video';
    if (mimeType.startsWith('audio/')) return 'audio';
    if (mimeType.includes('pdf') || mimeType.includes('document') || mimeType.includes('spreadsheet') || mimeType.includes('presentation')) {
        return 'document';
    }
    return 'other';
}

/**
 * Parse tags from comma-separated string
 */
function parseTagsFromString(tagString: string): string[] {
    if (!tagString) return [];
    return tagString.split(',').map(s => s.trim()).filter(Boolean);
}

/**
 * Format file size for display
 */
export function formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

/**
 * Get icon for asset type
 */
export function getAssetTypeIcon(type: Asset['type']): string {
    switch (type) {
        case 'image': return '🖼️';
        case 'video': return '🎬';
        case 'audio': return '🎵';
        case 'document': return '📄';
        default: return '📁';
    }
}
