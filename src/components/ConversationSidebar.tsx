"use client";

import React from 'react';
import Link from 'next/link';
import { Plus, MessageSquare, Trash2, Edit2, Search, Menu, X } from 'lucide-react';
import { Conversation } from '@/lib/conversationService';

interface ConversationSidebarProps {
    conversations: Conversation[];
    currentConversationId: string | null;
    onSelectConversation: (id: string) => void;
    onNewConversation: () => void;
    onDeleteConversation: (id: string) => void;
    isOpen: boolean;
    onToggle: () => void;
}

export function ConversationSidebar({
    conversations,
    currentConversationId,
    onSelectConversation,
    onNewConversation,
    onDeleteConversation,
    isOpen,
    onToggle
}: ConversationSidebarProps) {
    const [searchQuery, setSearchQuery] = React.useState('');

    // Group conversations by date
    const groupedConversations = React.useMemo(() => {
        const now = Date.now();
        const day = 24 * 60 * 60 * 1000;

        const filtered = conversations.filter(c =>
            c.title.toLowerCase().includes(searchQuery.toLowerCase())
        );

        return {
            today: filtered.filter(c => now - c.updatedAt < day),
            yesterday: filtered.filter(c => {
                const diff = now - c.updatedAt;
                return diff >= day && diff < 2 * day;
            }),
            lastWeek: filtered.filter(c => {
                const diff = now - c.updatedAt;
                return diff >= 2 * day && diff < 7 * day;
            }),
            lastMonth: filtered.filter(c => {
                const diff = now - c.updatedAt;
                return diff >= 7 * day && diff < 30 * day;
            }),
            older: filtered.filter(c => now - c.updatedAt >= 30 * day),
        };
    }, [conversations, searchQuery]);

    const ConversationItem = ({ conversation }: { conversation: Conversation }) => {
        const isActive = conversation.id === currentConversationId;
        const [isHovered, setIsHovered] = React.useState(false);

        return (
            <div
                className={`group relative flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer transition-all ${isActive
                        ? 'bg-white/10 text-white'
                        : 'text-slate-400 hover:bg-white/5 hover:text-white'
                    }`}
                onClick={() => onSelectConversation(conversation.id)}
                onMouseEnter={() => setIsHovered(true)}
                onMouseLeave={() => setIsHovered(false)}
            >
                <MessageSquare size={16} className="flex-shrink-0" />
                <span className="flex-1 text-sm truncate">{conversation.title}</span>
                {isHovered && !isActive && (
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            if (confirm('ลบบทสนทนานี้?')) {
                                onDeleteConversation(conversation.id);
                            }
                        }}
                        className="p-1.5 hover:bg-red-500/20 rounded-lg text-red-400 transition-all"
                    >
                        <Trash2 size={14} />
                    </button>
                )}
            </div>
        );
    };

    const ConversationGroup = ({ title, items }: { title: string; items: Conversation[] }) => {
        if (items.length === 0) return null;

        return (
            <div className="mb-4">
                <h3 className="text-xs font-semibold text-slate-500 uppercase mb-2 px-3">{title}</h3>
                <div className="space-y-1">
                    {items.map(conv => (
                        <ConversationItem key={conv.id} conversation={conv} />
                    ))}
                </div>
            </div>
        );
    };

    return (
        <>
            {/* Mobile Toggle Button */}
            <button
                onClick={onToggle}
                className="lg:hidden fixed top-4 left-4 z-50 p-2.5 bg-black/40 backdrop-blur-xl rounded-xl text-white border border-white/10"
            >
                {isOpen ? <X size={20} /> : <Menu size={20} />}
            </button>

            {/* Overlay for mobile */}
            {isOpen && (
                <div
                    className="lg:hidden fixed inset-0 bg-black/50 backdrop-blur-sm z-30"
                    onClick={onToggle}
                />
            )}

            {/* Sidebar */}
            <div
                className={`fixed lg:relative top-0 left-0 h-full w-80 bg-black/40 backdrop-blur-xl border-r border-white/10 flex flex-col transition-transform duration-300 z-40 ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
                    }`}
            >
                {/* Header */}
                <div className="p-4 border-b border-white/10">
                    <button
                        onClick={onNewConversation}
                        className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 rounded-xl text-white font-medium transition-all hover:scale-105 shadow-lg"
                    >
                        <Plus size={20} />
                        New Chat
                    </button>
                </div>

                {/* Search */}
                <div className="p-4 border-b border-white/10">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="ค้นหาบทสนทนา..."
                            className="w-full pl-10 pr-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white placeholder-slate-500 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/50 focus:outline-none transition-all"
                        />
                    </div>
                </div>

                {/* Conversations List */}
                <div className="flex-1 overflow-y-auto p-4">
                    {conversations.length === 0 ? (
                        <div className="text-center text-slate-500 mt-8">
                            <MessageSquare className="mx-auto mb-2 opacity-50" size={32} />
                            <p className="text-sm">ยังไม่มีบทสนทนา</p>
                            <p className="text-xs mt-1">เริ่มแชทใหม่ได้เลย!</p>
                        </div>
                    ) : (
                        <>
                            <ConversationGroup title="วันนี้" items={groupedConversations.today} />
                            <ConversationGroup title="เมื่อวาน" items={groupedConversations.yesterday} />
                            <ConversationGroup title="7 วันที่แล้ว" items={groupedConversations.lastWeek} />
                            <ConversationGroup title="30 วันที่แล้ว" items={groupedConversations.lastMonth} />
                            <ConversationGroup title="เก่ากว่า" items={groupedConversations.older} />
                        </>
                    )}
                </div>

                {/* Footer */}
                <div className="p-4 border-t border-white/10">
                    <Link href="/design">
                        <button className="w-full px-4 py-2.5 bg-white/5 hover:bg-white/10 rounded-xl text-slate-400 hover:text-white text-sm transition-all">
                            ← กลับไป Creative Studio
                        </button>
                    </Link>
                </div>
            </div>
        </>
    );
}
