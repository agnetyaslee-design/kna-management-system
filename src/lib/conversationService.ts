/**
 * Conversation Service (LocalStorage-based)
 * เก็บข้อมูลบทสนทนาใน localStorage แทน Firebase/n8n
 * ปลอดภัย ไม่กระทบส่วนอื่นของระบบ
 */

export interface Message {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    timestamp: number;
    isError?: boolean;
}

export interface Conversation {
    id: string;
    title: string;
    messages: Message[];
    createdAt: number;
    updatedAt: number;
}

const STORAGE_KEY = 'ai_conversations';

// Get all conversations
export function getConversations(): Conversation[] {
    if (typeof window === 'undefined') return [];
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : [];
}

// Save conversations
function saveConversations(conversations: Conversation[]) {
    if (typeof window === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations));
}

// Create new conversation
export function createConversation(title: string = 'New Chat'): Conversation {
    const newConv: Conversation = {
        id: Date.now().toString(),
        title,
        messages: [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
    };

    const conversations = getConversations();
    conversations.unshift(newConv);
    saveConversations(conversations);

    return newConv;
}

// Get specific conversation
export function getConversation(id: string): Conversation | null {
    const conversations = getConversations();
    return conversations.find(c => c.id === id) || null;
}

// Update conversation
export function updateConversation(id: string, updates: Partial<Conversation>) {
    const conversations = getConversations();
    const index = conversations.findIndex(c => c.id === id);

    if (index !== -1) {
        conversations[index] = {
            ...conversations[index],
            ...updates,
            updatedAt: Date.now(),
        };
        saveConversations(conversations);
    }
}

// Add message to conversation
export function addMessage(conversationId: string, message: Message) {
    const conversations = getConversations();
    const index = conversations.findIndex(c => c.id === conversationId);

    if (index !== -1) {
        conversations[index].messages.push(message);
        conversations[index].updatedAt = Date.now();

        // Auto-generate title from first user message
        if (conversations[index].messages.length === 1 && message.role === 'user') {
            const title = message.content.slice(0, 50) + (message.content.length > 50 ? '...' : '');
            conversations[index].title = title;
        }

        saveConversations(conversations);
    }
}

// Delete conversation
export function deleteConversation(id: string) {
    const conversations = getConversations();
    const filtered = conversations.filter(c => c.id !== id);
    saveConversations(filtered);
}

// Clear all conversations
export function clearAllConversations() {
    if (typeof window === 'undefined') return;
    localStorage.removeItem(STORAGE_KEY);
}
