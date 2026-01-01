"use client";

import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from "@/lib/useAuth";
import { usePermissions } from "@/lib/usePermissions";
import { AccessDenied } from "@/components/AccessDenied";
import {
    Sparkles, Send, Mic, Image as ImageIcon,
    Lightbulb, Palette, FileText, Zap, Copy,
    ThumbsUp, ThumbsDown, Bot, User
} from 'lucide-react';
import { sendMessageToN8n } from "@/lib/n8nService";
import { ConversationSidebar } from "@/components/ConversationSidebar";
import {
    getConversations,
    getConversation,
    createConversation,
    addMessage,
    deleteConversation,
    type Message,
    type Conversation
} from "@/lib/conversationService";

const QUICK_PROMPTS = [
    { icon: Lightbulb, label: 'ขอไอเดีย', prompt: 'ช่วยคิดไอเดียสำหรับแคมเปญการตลาด ที่น่าสนใจและสร้างสรรค์', gradient: 'from-amber-500 to-orange-600' },
    { icon: Palette, label: 'แนะนำสี', prompt: 'แนะนำ color palette สำหรับงาน modern และ professional', gradient: 'from-pink-500 to-rose-600' },
    { icon: FileText, label: 'สรุป Brief', prompt: 'ช่วยวิเคราะห์และสรุปประเด็นสำคัญจากข้อมูลที่ได้รับ', gradient: 'from-blue-500 to-cyan-600' },
    { icon: Zap, label: 'Feedback', prompt: 'วิเคราะห์ feedback และแนะนำแนวทางการปรับปรุง', gradient: 'from-purple-500 to-indigo-600' },
];

export default function AIAssistantPage() {
    const { user, loading: authLoading } = useAuth();
    const { hasPermission, loading: permLoading } = usePermissions();

    const [conversations, setConversations] = useState<Conversation[]>([]);
    const [currentConversationId, setCurrentConversationId] = useState<string | null>(null);
    const [messages, setMessages] = useState<Message[]>([]);
    const [input, setInput] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const [sidebarOpen, setSidebarOpen] = useState(true);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    // Load conversations on mount
    useEffect(() => {
        const convs = getConversations();
        setConversations(convs);

        // Auto-create first conversation if none exist
        if (convs.length === 0) {
            handleNewConversation();
        } else {
            // Load most recent conversation
            setCurrentConversationId(convs[0].id);
            setMessages(convs[0].messages);
        }
    }, []);

    // Scroll to bottom on new message
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    // Handle new conversation
    const handleNewConversation = () => {
        const newConv = createConversation();
        setConversations(getConversations());
        setCurrentConversationId(newConv.id);
        setMessages([]);
        setInput('');
    };

    // Handle select conversation
    const handleSelectConversation = (id: string) => {
        const conv = getConversation(id);
        if (conv) {
            setCurrentConversationId(id);
            setMessages(conv.messages);
            setInput('');
        }
    };

    // Handle delete conversation
    const handleDeleteConversation = (id: string) => {
        deleteConversation(id);
        const convs = getConversations();
        setConversations(convs);

        if (id === currentConversationId) {
            if (convs.length > 0) {
                setCurrentConversationId(convs[0].id);
                setMessages(convs[0].messages);
            } else {
                handleNewConversation();
            }
        }
    };

    // Handle send message
    const handleSend = async (text?: string) => {
        const messageText = text || input;
        if (!messageText.trim()) return;

        // Create conversation if none exists
        let convId = currentConversationId;
        if (!convId) {
            const newConv = createConversation();
            convId = newConv.id;
            setCurrentConversationId(convId);
            setConversations(getConversations());
        }

        // Add user message
        const userMessage: Message = {
            id: Date.now().toString(),
            role: 'user',
            content: messageText,
            timestamp: Date.now(),
        };

        setMessages(prev => [...prev, userMessage]);
        addMessage(convId, userMessage);
        setInput('');
        setIsTyping(true);

        try {
            // Send to n8n
            const result = await sendMessageToN8n({
                message: messageText,
                userId: user?.uid,
            });

            const aiMessage: Message = {
                id: (Date.now() + 1).toString(),
                role: 'assistant',
                content: result.error
                    ? `❌ ${result.error}\n\nกรุณาตรวจสอบว่า n8n workflow กำลังทำงานอยู่ที่ http://localhost:5678`
                    : result.response,
                timestamp: Date.now(),
                isError: !!result.error,
            };

            setMessages(prev => [...prev, aiMessage]);
            addMessage(convId, aiMessage);
            setConversations(getConversations());
        } catch (error) {
            const errorMessage: Message = {
                id: (Date.now() + 1).toString(),
                role: 'assistant',
                content: `❌ เกิดข้อผิดพลาดในการเชื่อมต่อ\n\nกรุณาตรวจสอบ:\n- n8n กำลังทำงานอยู่ที่ http://localhost:5678\n- Webhook workflow ถูกตั้งค่าแล้ว`,
                timestamp: Date.now(),
                isError: true,
            };
            setMessages(prev => [...prev, errorMessage]);
            addMessage(convId, errorMessage);
        } finally {
            setIsTyping(false);
        }
    };

    // Permission check
    if (!permLoading && !hasPermission("marketing.view")) {
        return <AccessDenied message="คุณไม่มีสิทธิ์เข้าถึง Creative Studio" />;
    }

    if (authLoading || permLoading) {
        return (
            <div className="h-screen w-full bg-gradient-to-br from-slate-950 via-purple-950/30 to-slate-950 flex items-center justify-center">
                <div className="text-white text-center">
                    <div className="w-16 h-16 border-4 border-purple-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                    <p className="text-lg">กำลังโหลด...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="h-screen w-full bg-gradient-to-br from-slate-950 via-purple-950/20 to-slate-950 flex overflow-hidden">
            {/* Sidebar */}
            <ConversationSidebar
                conversations={conversations}
                currentConversationId={currentConversationId}
                onSelectConversation={handleSelectConversation}
                onNewConversation={handleNewConversation}
                onDeleteConversation={handleDeleteConversation}
                isOpen={sidebarOpen}
                onToggle={() => setSidebarOpen(!sidebarOpen)}
            />

            {/* Main Chat Area */}
            <div className="flex-1 flex flex-col relative">
                {/* Animated Background */}
                <div className="absolute inset-0 overflow-hidden pointer-events-none">
                    <div className="absolute top-0 left-1/4 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl animate-pulse" />
                    <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl animate-pulse delay-1000" />
                </div>

                {/* Header */}
                <header className="flex-shrink-0 border-b border-white/10 bg-black/40 backdrop-blur-xl px-6 py-4 relative z-10">
                    <div className="flex items-center justify-center">
                        <div className="flex items-center gap-2">
                            <div className="w-8 h-8 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-lg flex items-center justify-center">
                                <Sparkles className="text-white" size={18} />
                            </div>
                            <h1 className="text-xl font-bold text-white">AI Creative Assistant</h1>
                        </div>
                    </div>
                </header>

                {/* Messages */}
                <div className="flex-1 overflow-y-auto px-6 py-8 relative z-10">
                    <div className="max-w-4xl mx-auto space-y-6">
                        {messages.length === 0 ? (
                            <div className="text-center text-white mt-20">
                                <div className="w-20 h-20 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-2xl shadow-purple-500/50">
                                    <Sparkles size={40} />
                                </div>
                                <h2 className="text-3xl font-bold mb-3">ยินดีต้อนรับ!</h2>
                                <p className="text-slate-400 text-lg mb-8">เริ่มบทสนทนาใหม่กับ AI Creative Assistant</p>
                                <div className="flex flex-wrap gap-3 justify-center max-w-2xl mx-auto">
                                    {QUICK_PROMPTS.map(prompt => (
                                        <button
                                            key={prompt.label}
                                            onClick={() => handleSend(prompt.prompt)}
                                            className={`flex items-center gap-2 px-5 py-3 bg-gradient-to-r ${prompt.gradient} rounded-2xl text-white font-medium shadow-lg hover:shadow-xl transition-all hover:scale-105`}
                                        >
                                            <prompt.icon size={18} />
                                            {prompt.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        ) : (
                            <>
                                {messages.map(message => (
                                    <div
                                        key={message.id}
                                        className={`flex gap-4 ${message.role === 'user' ? 'justify-end' : ''} animate-fadeIn`}
                                    >
                                        {message.role === 'assistant' && (
                                            <div className="flex-shrink-0 w-10 h-10 rounded-2xl bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-purple-500/50">
                                                <Bot size={20} className="text-white" />
                                            </div>
                                        )}

                                        <div className={`max-w-2xl ${message.role === 'user' ? 'order-first' : ''}`}>
                                            <div className={`rounded-3xl p-5 shadow-xl transition-all hover:shadow-2xl ${message.role === 'user'
                                                ? 'bg-gradient-to-br from-indigo-600 to-purple-600 text-white'
                                                : message.isError
                                                    ? 'bg-red-500/10 backdrop-blur-xl border border-red-500/30 text-red-200'
                                                    : 'bg-white/5 backdrop-blur-xl border border-white/10 text-white'
                                                }`}>
                                                <div className="prose prose-invert prose-sm max-w-none">
                                                    {message.content.split('\n').map((line, i) => {
                                                        if (line.startsWith('## ')) {
                                                            return <h3 key={i} className="text-lg font-bold mt-3 mb-2 text-white">{line.replace('## ', '')}</h3>;
                                                        }
                                                        if (line.startsWith('### ')) {
                                                            return <h4 key={i} className="text-md font-semibold mt-2 mb-1 text-white">{line.replace('### ', '')}</h4>;
                                                        }
                                                        if (line.startsWith('**') && line.endsWith('**')) {
                                                            return <p key={i} className="font-bold text-white">{line.replace(/\*\*/g, '')}</p>;
                                                        }
                                                        if (line.startsWith('- ')) {
                                                            return <li key={i} className="ml-4 text-white/90">{line.replace('- ', '')}</li>;
                                                        }
                                                        return <p key={i} className="text-white/90">{line || <br />}</p>;
                                                    })}
                                                </div>
                                            </div>

                                            {message.role === 'assistant' && !message.isError && (
                                                <div className="flex items-center gap-2 mt-3 ml-2">
                                                    <button className="p-2 hover:bg-white/10 rounded-lg text-slate-500 hover:text-white transition-all">
                                                        <Copy size={16} />
                                                    </button>
                                                    <button className="p-2 hover:bg-white/10 rounded-lg text-slate-500 hover:text-emerald-400 transition-all">
                                                        <ThumbsUp size={16} />
                                                    </button>
                                                    <button className="p-2 hover:bg-white/10 rounded-lg text-slate-500 hover:text-red-400 transition-all">
                                                        <ThumbsDown size={16} />
                                                    </button>
                                                </div>
                                            )}
                                        </div>

                                        {message.role === 'user' && (
                                            <div className="flex-shrink-0 w-10 h-10 rounded-2xl bg-gradient-to-br from-slate-700 to-slate-600 flex items-center justify-center shadow-lg">
                                                <User size={20} className="text-slate-200" />
                                            </div>
                                        )}
                                    </div>
                                ))}

                                {isTyping && (
                                    <div className="flex gap-4 animate-fadeIn">
                                        <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-purple-500/50">
                                            <Bot size={20} className="text-white" />
                                        </div>
                                        <div className="bg-white/5 backdrop-blur-xl rounded-3xl px-6 py-4 border border-white/10 shadow-xl">
                                            <div className="flex gap-2">
                                                <div className="w-2.5 h-2.5 bg-purple-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                                                <div className="w-2.5 h-2.5 bg-purple-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                                                <div className="w-2.5 h-2.5 bg-purple-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                                            </div>
                                        </div>
                                    </div>
                                )}

                                <div ref={messagesEndRef} />
                            </>
                        )}
                    </div>
                </div>

                {/* Input */}
                <div className="flex-shrink-0 px-6 py-5 border-t border-white/10 bg-black/40 backdrop-blur-xl relative z-10">
                    <div className="max-w-4xl mx-auto flex gap-3">
                        <button className="p-3.5 bg-white/5 hover:bg-white/10 rounded-2xl text-slate-400 hover:text-white transition-all hover:scale-105 border border-white/10">
                            <ImageIcon size={22} />
                        </button>
                        <button className="p-3.5 bg-white/5 hover:bg-white/10 rounded-2xl text-slate-400 hover:text-white transition-all hover:scale-105 border border-white/10">
                            <Mic size={22} />
                        </button>
                        <div className="flex-1 relative">
                            <input
                                type="text"
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                                placeholder="พิมพ์ข้อความของคุณที่นี่..."
                                className="w-full px-6 py-4 bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl text-white placeholder-slate-500 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/50 focus:outline-none pr-14 transition-all"
                            />
                            <button
                                onClick={() => handleSend()}
                                disabled={!input.trim()}
                                className="absolute right-2 top-1/2 -translate-y-1/2 p-3 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 rounded-xl text-white disabled:opacity-40 disabled:cursor-not-allowed transition-all hover:scale-105 shadow-lg disabled:hover:scale-100"
                            >
                                <Send size={20} />
                            </button>
                        </div>
                    </div>
                    <p className="text-center text-xs text-slate-500 mt-3 max-w-4xl mx-auto">
                        AI อาจให้คำตอบที่ไม่ถูกต้อง กรุณาตรวจสอบข้อมูลก่อนใช้งาน
                    </p>
                </div>
            </div>

            <style jsx>{`
                @keyframes fadeIn {
                    from {
                        opacity: 0;
                        transform: translateY(10px);
                    }
                    to {
                        opacity: 1;
                        transform: translateY(0);
                    }
                }
                .animate-fadeIn {
                    animation: fadeIn 0.3s ease-out;
                }
            `}</style>
        </div>
    );
}
