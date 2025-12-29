"use client";

import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from "@/lib/useAuth";
import { usePermissions } from "@/lib/usePermissions";
import { AccessDenied } from "@/components/AccessDenied";
import Link from "next/link";
import {
    ArrowLeft, Sparkles, Send, Mic, Image as ImageIcon,
    Lightbulb, Palette, FileText, Zap, RefreshCw, Copy,
    ThumbsUp, ThumbsDown, MoreHorizontal, Bot, User
} from 'lucide-react';

interface Message {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    timestamp: Date;
}

const QUICK_PROMPTS = [
    { icon: Lightbulb, label: 'ขอไอเดีย', prompt: 'ช่วยคิดไอเดียสำหรับแคมเปญการตลาดใหม่' },
    { icon: Palette, label: 'แนะนำสี', prompt: 'แนะนำ color palette สำหรับงาน modern และ professional' },
    { icon: FileText, label: 'สรุป Brief', prompt: 'ช่วยสรุปประเด็นสำคัญจาก brief ที่ได้รับ' },
    { icon: Zap, label: 'Feedback', prompt: 'ช่วยวิเคราะห์ feedback และแนะนำการแก้ไข' },
];

const SAMPLE_RESPONSES: Record<string, string> = {
    'ขอไอเดียสำหรับแคมเปญ': `## 💡 ไอเดียแคมเปญการตลาด

**1. "Behind the Scenes"**
- แชร์เบื้องหลังการทำงานของทีม
- สร้าง Connection กับลูกค้า
- เหมาะสำหรับ Social Media

**2. "User Generated Content"**
- ให้ลูกค้ามีส่วนร่วมสร้าง content
- Hashtag challenge
- เพิ่ม Engagement

**3. "Limited Edition Collaboration"**
- ร่วมมือกับ Influencer/Brand อื่น
- สร้าง Buzz และ Exclusivity
- กระตุ้นยอดขาย

ต้องการรายละเอียดเพิ่มเติมสำหรับไอเดียไหนไหมครับ?`,
    'แนะนำสี': `## 🎨 Color Palette Recommendations

### Modern & Professional
| Color | Hex | Usage |
|-------|-----|-------|
| Deep Navy | #0f172a | Primary/Background |
| Royal Blue | #3b82f6 | Accent/CTA |
| Pure White | #ffffff | Text/Cards |
| Soft Gray | #94a3b8 | Secondary Text |

### Tips:
- ใช้ 60-30-10 rule (หลัก-รอง-เน้น)
- Navy + Blue สร้าง Trust & Authority
- White space ช่วยให้ดู Clean

ต้องการ palette แบบอื่นไหมครับ? เช่น Warm, Bold, หรือ Minimal`,
    'default': `ขอบคุณสำหรับคำถามครับ! 

ผมเป็น AI Assistant ของ Creative Studio พร้อมช่วยเหลือคุณในเรื่อง:

- 💡 **ไอเดีย & Brainstorm**
- 🎨 **Design Suggestions**
- 📝 **สรุป Brief & Feedback**
- ✨ **Creative Direction**

บอกได้เลยว่าต้องการช่วยเหลือเรื่องอะไรครับ?`
};

export default function AIAssistantPage() {
    const { user, loading: authLoading } = useAuth();
    const { hasPermission, loading: permLoading } = usePermissions();

    const [messages, setMessages] = useState<Message[]>([
        {
            id: '1',
            role: 'assistant',
            content: `สวัสดีครับ! 👋 ผมเป็น **AI Creative Assistant** พร้อมช่วยเหลือคุณ

ผมสามารถช่วย:
- 💡 คิดไอเดียสร้างสรรค์
- 🎨 แนะนำ Design direction
- 📝 สรุป Brief และ Feedback
- ✨ วิเคราะห์และปรับปรุงงาน

ลองถามหรือเลือก Quick Prompt ด้านล่างได้เลยครับ!`,
            timestamp: new Date(),
        }
    ]);
    const [input, setInput] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    // Scroll to bottom on new message
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    // Handle send message
    const handleSend = async (text?: string) => {
        const messageText = text || input;
        if (!messageText.trim()) return;

        // Add user message
        const userMessage: Message = {
            id: Date.now().toString(),
            role: 'user',
            content: messageText,
            timestamp: new Date(),
        };
        setMessages(prev => [...prev, userMessage]);
        setInput('');
        setIsTyping(true);

        // Simulate AI response
        setTimeout(() => {
            let response = SAMPLE_RESPONSES['default'];
            if (messageText.includes('ไอเดีย') || messageText.includes('แคมเปญ')) {
                response = SAMPLE_RESPONSES['ขอไอเดียสำหรับแคมเปญ'];
            } else if (messageText.includes('สี') || messageText.includes('color') || messageText.includes('palette')) {
                response = SAMPLE_RESPONSES['แนะนำสี'];
            }

            const aiMessage: Message = {
                id: (Date.now() + 1).toString(),
                role: 'assistant',
                content: response,
                timestamp: new Date(),
            };
            setMessages(prev => [...prev, aiMessage]);
            setIsTyping(false);
        }, 1500);
    };

    // Permission check
    if (!permLoading && !hasPermission("marketing.view")) {
        return <AccessDenied message="คุณไม่มีสิทธิ์เข้าถึง Creative Studio" />;
    }

    if (authLoading || permLoading) {
        return (
            <div className="h-screen w-full bg-slate-950 flex items-center justify-center">
                <div className="text-white text-center">
                    <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                    <p>Loading...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="h-screen w-full bg-gradient-to-br from-slate-950 via-indigo-950/30 to-purple-950/20 flex flex-col overflow-hidden">
            {/* Header */}
            <header className="flex-shrink-0 border-b border-white/10 bg-black/30 backdrop-blur-xl px-4 py-3">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <Link href="/design">
                            <button className="p-2 hover:bg-white/10 rounded-lg text-white/70 hover:text-white transition-all">
                                <ArrowLeft size={20} />
                            </button>
                        </Link>
                        <div>
                            <h1 className="text-lg font-bold text-white flex items-center gap-2">
                                <Sparkles className="text-purple-400" size={20} />
                                AI Creative Assistant
                            </h1>
                            <p className="text-xs text-slate-400">ผู้ช่วยอัจฉริยะของทีม Creative</p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <button className="p-2 hover:bg-white/10 rounded-lg text-slate-400 hover:text-white">
                            <RefreshCw size={18} />
                        </button>
                    </div>
                </div>
            </header>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {messages.map(message => (
                    <div
                        key={message.id}
                        className={`flex gap-3 ${message.role === 'user' ? 'justify-end' : ''}`}
                    >
                        {message.role === 'assistant' && (
                            <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center">
                                <Bot size={16} className="text-white" />
                            </div>
                        )}

                        <div className={`max-w-2xl ${message.role === 'user' ? 'order-first' : ''}`}>
                            <div className={`rounded-2xl p-4 ${message.role === 'user'
                                    ? 'bg-indigo-600 text-white'
                                    : 'bg-slate-800/80 text-white border border-white/10'
                                }`}>
                                <div className="prose prose-invert prose-sm max-w-none">
                                    {message.content.split('\n').map((line, i) => {
                                        if (line.startsWith('## ')) {
                                            return <h3 key={i} className="text-lg font-bold mt-2 mb-2">{line.replace('## ', '')}</h3>;
                                        }
                                        if (line.startsWith('### ')) {
                                            return <h4 key={i} className="text-md font-semibold mt-2 mb-1">{line.replace('### ', '')}</h4>;
                                        }
                                        if (line.startsWith('**') && line.endsWith('**')) {
                                            return <p key={i} className="font-bold">{line.replace(/\*\*/g, '')}</p>;
                                        }
                                        if (line.startsWith('- ')) {
                                            return <li key={i} className="ml-4">{line.replace('- ', '')}</li>;
                                        }
                                        if (line.startsWith('| ')) {
                                            return null; // Skip table rows for simplicity
                                        }
                                        return <p key={i}>{line || <br />}</p>;
                                    })}
                                </div>
                            </div>

                            {message.role === 'assistant' && (
                                <div className="flex items-center gap-2 mt-2 ml-2">
                                    <button className="p-1.5 hover:bg-white/10 rounded text-slate-500 hover:text-white">
                                        <Copy size={14} />
                                    </button>
                                    <button className="p-1.5 hover:bg-white/10 rounded text-slate-500 hover:text-emerald-400">
                                        <ThumbsUp size={14} />
                                    </button>
                                    <button className="p-1.5 hover:bg-white/10 rounded text-slate-500 hover:text-red-400">
                                        <ThumbsDown size={14} />
                                    </button>
                                </div>
                            )}
                        </div>

                        {message.role === 'user' && (
                            <div className="flex-shrink-0 w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center">
                                <User size={16} className="text-slate-300" />
                            </div>
                        )}
                    </div>
                ))}

                {isTyping && (
                    <div className="flex gap-3">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center">
                            <Bot size={16} className="text-white" />
                        </div>
                        <div className="bg-slate-800/80 rounded-2xl px-4 py-3 border border-white/10">
                            <div className="flex gap-1">
                                <div className="w-2 h-2 bg-slate-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                                <div className="w-2 h-2 bg-slate-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                                <div className="w-2 h-2 bg-slate-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                            </div>
                        </div>
                    </div>
                )}

                <div ref={messagesEndRef} />
            </div>

            {/* Quick Prompts */}
            <div className="flex-shrink-0 px-4 py-2 border-t border-white/5 bg-black/20">
                <div className="flex gap-2 overflow-x-auto pb-2">
                    {QUICK_PROMPTS.map(prompt => (
                        <button
                            key={prompt.label}
                            onClick={() => handleSend(prompt.prompt)}
                            className="flex-shrink-0 flex items-center gap-2 px-3 py-2 bg-slate-800 hover:bg-slate-700 rounded-full text-sm text-slate-300 hover:text-white transition-all"
                        >
                            <prompt.icon size={14} />
                            {prompt.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Input */}
            <div className="flex-shrink-0 p-4 border-t border-white/10 bg-black/30">
                <div className="flex gap-3">
                    <button className="p-3 bg-slate-800 hover:bg-slate-700 rounded-xl text-slate-400 hover:text-white transition-all">
                        <ImageIcon size={20} />
                    </button>
                    <button className="p-3 bg-slate-800 hover:bg-slate-700 rounded-xl text-slate-400 hover:text-white transition-all">
                        <Mic size={20} />
                    </button>
                    <div className="flex-1 relative">
                        <input
                            type="text"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                            placeholder="ถามอะไรก็ได้..."
                            className="w-full px-4 py-3 bg-slate-800 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none pr-12"
                        />
                        <button
                            onClick={() => handleSend()}
                            disabled={!input.trim()}
                            className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-white disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                        >
                            <Send size={18} />
                        </button>
                    </div>
                </div>
                <p className="text-center text-xs text-slate-500 mt-2">
                    AI อาจให้คำตอบที่ไม่ถูกต้อง กรุณาตรวจสอบข้อมูลก่อนใช้งาน
                </p>
            </div>
        </div>
    );
}
