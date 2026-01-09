"use client";

import React, { useState, useCallback, useEffect } from 'react';
import {
    Brain, Sparkles, Send, Mic, MicOff, Paperclip, RotateCcw,
    Check, Edit3, Zap, Clock, AlertTriangle, History, ChevronDown,
    Linkedin, Facebook, Play, Youtube, X, Eye, EyeOff,
    Target, MessageSquare, TrendingUp, Shield, Volume2,
    Save, FolderOpen, Plus, Loader2, FileText, ChevronRight,
    Calendar, Copy, CheckCircle2
} from 'lucide-react';
import {
    saveContent, listContents, loadContent,
    CEOContent, platformsToString, stringToPlatforms
} from '@/lib/ceoStudioService';
import { generateContent, generateContentMock, type GeneratedContent } from '@/lib/aiService';
import { useVoiceRecognition, useAudioVisualizer } from '@/lib/useVoiceRecognition';

// --- Types ---
type Persona = 'visionary' | 'strategic' | 'market';
type ContentObjective = 'thought_leadership' | 'market_opinion' | 'internal_vision' | 'brand_positioning';
type Platform = 'linkedin' | 'facebook' | 'tiktok' | 'youtube';
type ApprovalStatus = 'draft' | 'refined' | 'approved' | 'scheduled';
type InputTab = 'text' | 'voice' | 'context';

// --- Constants ---
const PERSONAS = {
    visionary: { label: 'CEO – Visionary', icon: '🔮', description: 'มองการณ์ไกล สร้างแรงบันดาลใจ' },
    strategic: { label: 'CEO – Strategic', icon: '♟️', description: 'วิเคราะห์ลึก ตัดสินใจแม่นยำ' },
    market: { label: 'CEO – Market Insight', icon: '📊', description: 'เข้าใจตลาด รู้ทันเทรนด์' }
};

const OBJECTIVES = {
    thought_leadership: { label: 'Thought Leadership', icon: '💡' },
    market_opinion: { label: 'Market Opinion', icon: '📈' },
    internal_vision: { label: 'Internal Vision', icon: '🎯' },
    brand_positioning: { label: 'Brand Positioning', icon: '🏆' }
};

const PLATFORMS = {
    linkedin: { label: 'LinkedIn', icon: Linkedin, color: 'bg-blue-600' },
    facebook: { label: 'Facebook', icon: Facebook, color: 'bg-blue-500' },
    tiktok: { label: 'TikTok', icon: Play, color: 'bg-black' },
    youtube: { label: 'YouTube Shorts', icon: Youtube, color: 'bg-red-600' }
};

const FORBIDDEN_ITEMS = [
    { id: 'sales', label: 'Sales Pitch', active: true },
    { id: 'overclaim', label: 'Overclaim', active: true },
    { id: 'drama', label: 'Drama / Controversy', active: true }
];

// --- Mock AI Content ---
const MOCK_HOOKS = {
    calm: '"ในโลกที่เปลี่ยนแปลงเร็ว สิ่งที่สำคัญคือการปรับตัว"',
    sharp: '"ธุรกิจที่ไม่ใช้ AI ในปี 2026? เตรียมตัวหายไปจากตลาดได้เลย"',
    insight: '"85% ของ CEO ระดับโลกกำลังลงทุนใน AI — คุณล่ะ?"'
};

const MOCK_CORE_MESSAGE = {
    main: 'AI ไม่ใช่ทางเลือก แต่เป็นความจำเป็นสำหรับธุรกิจยุคใหม่',
    support: 'ข้อมูลจาก McKinsey ชี้ว่าบริษัทที่ใช้ AI มีประสิทธิภาพสูงกว่า 40%',
    standpoint: 'K.N.A. เชื่อมั่นในการเป็นผู้นำการเปลี่ยนแปลง ไม่ใช่ผู้ตาม'
};

const MOCK_OUTPUT = {
    script_30s: 'ปี 2026 ธุรกิจที่ไม่ปรับตัวจะหายไป... [30 วินาที]',
    script_60s: 'ผมอยู่ในวงการมา 20 ปี ไม่เคยเห็นการเปลี่ยนแปลงครั้งใหญ่ขนาดนี้... [60 วินาที]',
    caption: '🚀 AI ไม่ใช่อนาคต — มันคือปัจจุบัน #Leadership #AI #Business',
    cta_soft: 'คุณคิดอย่างไร? มาแชร์ความเห็นกัน',
    cta_authority: 'ติดตามผมเพื่อ insights เจาะลึกทุกสัปดาห์'
};

// --- Sub Components ---

function GlassCard({ children, className = '' }: { children: React.ReactNode; className?: string }) {
    return (
        <div className={`bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl ${className}`}>
            {children}
        </div>
    );
}

function PersonaSelector({ selected, onSelect }: { selected: Persona; onSelect: (p: Persona) => void }) {
    const [open, setOpen] = useState(false);
    const current = PERSONAS[selected];

    return (
        <div className="relative">
            <button
                onClick={() => setOpen(!open)}
                className="flex items-center gap-3 px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl transition-all group"
            >
                <span className="text-2xl">{current.icon}</span>
                <div className="text-left">
                    <div className="text-sm font-semibold text-white">{current.label}</div>
                    <div className="text-xs text-slate-400">{current.description}</div>
                </div>
                <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>

            {open && (
                <div className="absolute top-full left-0 mt-2 w-72 bg-slate-900/95 backdrop-blur-xl border border-white/10 rounded-xl shadow-2xl z-50 overflow-hidden">
                    {(Object.entries(PERSONAS) as [Persona, typeof PERSONAS.visionary][]).map(([key, persona]) => (
                        <button
                            key={key}
                            onClick={() => { onSelect(key); setOpen(false); }}
                            className={`w-full flex items-center gap-3 px-4 py-3 hover:bg-white/10 transition-all ${selected === key ? 'bg-pink-500/20 border-l-2 border-pink-500' : ''}`}
                        >
                            <span className="text-2xl">{persona.icon}</span>
                            <div className="text-left">
                                <div className="text-sm font-semibold text-white">{persona.label}</div>
                                <div className="text-xs text-slate-400">{persona.description}</div>
                            </div>
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}

function ToneSlider({ label, leftLabel, rightLabel, value, onChange }: {
    label: string;
    leftLabel: string;
    rightLabel: string;
    value: number;
    onChange: (v: number) => void;
}) {
    return (
        <div className="space-y-2">
            <div className="text-xs font-medium text-slate-400 uppercase tracking-wider">{label}</div>
            <div className="flex items-center gap-3">
                <span className="text-xs text-slate-500 w-12">{leftLabel}</span>
                <div className="flex-1 relative h-2 bg-white/10 rounded-full overflow-hidden">
                    <div
                        className="absolute left-0 top-0 h-full bg-gradient-to-r from-pink-500 to-pink-400 rounded-full transition-all"
                        style={{ width: `${value}%` }}
                    />
                    <input
                        type="range"
                        min="0"
                        max="100"
                        value={value}
                        onChange={(e) => onChange(Number(e.target.value))}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                    <div
                        className="absolute top-1/2 -translate-y-1/2 w-4 h-4 bg-white rounded-full shadow-lg border-2 border-pink-500 transition-all pointer-events-none"
                        style={{ left: `calc(${value}% - 8px)` }}
                    />
                </div>
                <span className="text-xs text-slate-500 w-12 text-right">{rightLabel}</span>
            </div>
        </div>
    );
}

function ThoughtBlock({ title, items, editable = true, onEdit }: {
    title: string;
    items: { label: string; content: string; key?: string }[];
    editable?: boolean;
    onEdit?: (key: string, value: string) => void;
}) {
    const [editing, setEditing] = useState<number | null>(null);
    const [editValues, setEditValues] = useState<Record<number, string>>({});

    return (
        <div className="space-y-3">
            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                <Sparkles className="w-3 h-3 text-pink-400" />
                {title}
            </h4>
            <div className="space-y-2">
                {items.map((item, idx) => (
                    <div key={idx} className="group">
                        <div className="text-xs text-slate-500 mb-1">{item.label}</div>
                        <div
                            className={`p-3 bg-white/5 rounded-xl border border-white/5 text-sm text-slate-200 leading-relaxed
                ${editable ? 'hover:bg-white/10 hover:border-pink-500/30 cursor-text transition-all' : ''}`}
                            onClick={() => editable && setEditing(idx)}
                        >
                            {editing === idx ? (
                                <textarea
                                    autoFocus
                                    value={editValues[idx] ?? item.content}
                                    onChange={(e) => setEditValues(prev => ({ ...prev, [idx]: e.target.value }))}
                                    onBlur={() => {
                                        if (onEdit && item.key && editValues[idx]) {
                                            onEdit(item.key, editValues[idx]);
                                        }
                                        setEditing(null);
                                    }}
                                    className="w-full bg-transparent outline-none resize-none"
                                    rows={2}
                                />
                            ) : (
                                <span className="italic">{editValues[idx] ?? item.content}</span>
                            )}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

function ApprovalButton({ icon: Icon, label, variant = 'default', onClick, loading = false, disabled = false }: {
    icon: React.ElementType;
    label: string;
    variant?: 'default' | 'primary' | 'success';
    onClick?: () => void;
    loading?: boolean;
    disabled?: boolean;
}) {
    const variants = {
        default: 'bg-white/5 hover:bg-white/10 text-slate-300 border-white/10',
        primary: 'bg-pink-500/20 hover:bg-pink-500/30 text-pink-300 border-pink-500/30',
        success: 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border-emerald-500/30'
    };

    return (
        <button
            onClick={onClick}
            disabled={loading || disabled}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border transition-all text-sm font-medium ${variants[variant]} ${(loading || disabled) ? 'opacity-50 cursor-not-allowed' : ''}`}
        >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Icon className="w-4 h-4" />}
            {label}
        </button>
    );
}

function StatusBadge({ status }: { status: ApprovalStatus }) {
    const configs: Record<ApprovalStatus, { label: string; color: string; icon: React.ElementType }> = {
        draft: { label: 'Draft', color: 'text-slate-400 bg-slate-500/20', icon: Edit3 },
        refined: { label: 'Refined', color: 'text-amber-400 bg-amber-500/20', icon: Zap },
        approved: { label: 'Approved', color: 'text-emerald-400 bg-emerald-500/20', icon: Check },
        scheduled: { label: 'Scheduled', color: 'text-blue-400 bg-blue-500/20', icon: Clock }
    };

    const config = configs[status];
    const Icon = config.icon;

    return (
        <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold ${config.color}`}>
            <Icon className="w-3 h-3" />
            {config.label}
        </div>
    );
}

// --- Schedule Modal ---
function ScheduleModal({
    isOpen,
    onClose,
    scheduledDate,
    scheduledTime,
    onDateChange,
    onTimeChange,
    onSchedule,
    platforms
}: {
    isOpen: boolean;
    onClose: () => void;
    scheduledDate: string;
    scheduledTime: string;
    onDateChange: (date: string) => void;
    onTimeChange: (time: string) => void;
    onSchedule: () => void;
    platforms: Set<Platform>;
}) {
    if (!isOpen) return null;

    const minDate = new Date().toISOString().split('T')[0];

    return (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
            <div className="bg-slate-900 border border-white/10 rounded-2xl p-6 w-full max-w-md shadow-2xl">
                <div className="flex items-center justify-between mb-6">
                    <h3 className="text-lg font-bold text-white flex items-center gap-2">
                        <Calendar className="w-5 h-5 text-pink-400" />
                        ตั้งเวลาโพสต์
                    </h3>
                    <button
                        onClick={onClose}
                        className="p-1.5 hover:bg-white/10 rounded-lg transition-colors"
                    >
                        <X className="w-5 h-5 text-slate-400" />
                    </button>
                </div>

                <div className="space-y-4">
                    {/* Platforms to post */}
                    <div>
                        <label className="block text-xs font-medium text-slate-400 mb-2 uppercase tracking-wider">
                            แพลตฟอร์มที่จะโพสต์
                        </label>
                        <div className="flex flex-wrap gap-2">
                            {Array.from(platforms).map(p => {
                                const plat = PLATFORMS[p];
                                const Icon = plat.icon;
                                return (
                                    <span key={p} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm text-white ${plat.color}`}>
                                        <Icon className="w-4 h-4" />
                                        {plat.label}
                                    </span>
                                );
                            })}
                        </div>
                    </div>

                    {/* Date Picker */}
                    <div>
                        <label className="block text-xs font-medium text-slate-400 mb-2 uppercase tracking-wider">
                            วันที่
                        </label>
                        <input
                            type="date"
                            value={scheduledDate}
                            onChange={(e) => onDateChange(e.target.value)}
                            min={minDate}
                            className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white focus:outline-none focus:border-pink-500/50 focus:ring-1 focus:ring-pink-500/20"
                        />
                    </div>

                    {/* Time Picker */}
                    <div>
                        <label className="block text-xs font-medium text-slate-400 mb-2 uppercase tracking-wider">
                            เวลา
                        </label>
                        <input
                            type="time"
                            value={scheduledTime}
                            onChange={(e) => onTimeChange(e.target.value)}
                            className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white focus:outline-none focus:border-pink-500/50 focus:ring-1 focus:ring-pink-500/20"
                        />
                    </div>

                    {/* Quick Time Options */}
                    <div>
                        <label className="block text-xs font-medium text-slate-400 mb-2 uppercase tracking-wider">
                            เวลายอดนิยม
                        </label>
                        <div className="grid grid-cols-3 gap-2">
                            {['09:00', '12:00', '18:00'].map(time => (
                                <button
                                    key={time}
                                    onClick={() => onTimeChange(time)}
                                    className={`px-3 py-2 rounded-lg text-sm transition-colors ${scheduledTime === time
                                        ? 'bg-pink-500/20 text-pink-300 border border-pink-500/30'
                                        : 'bg-white/5 text-slate-400 hover:bg-white/10'
                                        }`}
                                >
                                    {time}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Actions */}
                <div className="flex gap-3 mt-6">
                    <button
                        onClick={onClose}
                        className="flex-1 px-4 py-2.5 bg-white/5 hover:bg-white/10 text-slate-300 rounded-xl transition-colors"
                    >
                        ยกเลิก
                    </button>
                    <button
                        onClick={onSchedule}
                        disabled={!scheduledDate || !scheduledTime}
                        className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-medium transition-all ${scheduledDate && scheduledTime
                            ? 'bg-pink-500 hover:bg-pink-600 text-white shadow-lg shadow-pink-500/25'
                            : 'bg-slate-700 text-slate-400 cursor-not-allowed'
                            }`}
                    >
                        <Calendar className="w-4 h-4" />
                        ตั้งเวลา
                    </button>
                </div>
            </div>
        </div>
    );
}

// --- Content History Sidebar ---
function ContentHistorySidebar({
    contents,
    loading,
    onLoad,
    onRefresh,
    selectedId
}: {
    contents: CEOContent[];
    loading: boolean;
    onLoad: (content: CEOContent) => void;
    onRefresh: () => void;
    selectedId?: string;
}) {
    return (
        <div className="w-72 border-l border-white/5 bg-slate-950/50 flex flex-col">
            <div className="p-4 border-b border-white/5 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-300 flex items-center gap-2">
                    <FolderOpen className="w-4 h-4" />
                    Content History
                </h3>
                <button
                    onClick={onRefresh}
                    className="p-1.5 hover:bg-white/10 rounded-lg transition-colors"
                    title="Refresh"
                >
                    <RotateCcw className={`w-4 h-4 text-slate-400 ${loading ? 'animate-spin' : ''}`} />
                </button>
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-1">
                {loading && contents.length === 0 ? (
                    <div className="flex items-center justify-center py-8">
                        <Loader2 className="w-6 h-6 text-slate-400 animate-spin" />
                    </div>
                ) : contents.length === 0 ? (
                    <div className="text-center py-8 text-slate-500 text-sm">
                        <FileText className="w-8 h-8 mx-auto mb-2 opacity-50" />
                        <p>ยังไม่มี Content</p>
                        <p className="text-xs mt-1">เมื่อบันทึกจะแสดงที่นี่</p>
                    </div>
                ) : (
                    contents.map((content) => (
                        <button
                            key={content.id}
                            onClick={() => onLoad(content)}
                            className={`w-full text-left p-3 rounded-xl transition-all group ${selectedId === content.id
                                ? 'bg-pink-500/20 border border-pink-500/30'
                                : 'bg-white/5 hover:bg-white/10 border border-transparent'
                                }`}
                        >
                            <div className="flex items-start justify-between gap-2">
                                <div className="flex-1 min-w-0">
                                    <p className="text-sm text-white truncate">
                                        {content.input_text?.slice(0, 40) || 'Untitled'}...
                                    </p>
                                    <div className="flex items-center gap-2 mt-1">
                                        <span className="text-xs text-slate-500">
                                            {PERSONAS[content.persona as Persona]?.icon || '🔮'}
                                        </span>
                                        <StatusBadge status={content.status} />
                                    </div>
                                    {content.created_at && (
                                        <p className="text-xs text-slate-500 mt-1">
                                            {new Date(content.created_at).toLocaleDateString('th-TH')}
                                        </p>
                                    )}
                                </div>
                                <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-pink-400 transition-colors" />
                            </div>
                        </button>
                    ))
                )}
            </div>
        </div>
    );
}

// --- Main Page Component ---

export default function CEOStudioPage() {
    // State
    const [persona, setPersona] = useState<Persona>('visionary');
    const [objective, setObjective] = useState<ContentObjective>('thought_leadership');
    const [platforms, setPlatforms] = useState<Set<Platform>>(new Set(['linkedin']));
    const [toneCalm, setToneCalm] = useState(30);
    const [toneSafe, setToneSafe] = useState(40);
    const [inputTab, setInputTab] = useState<InputTab>('text');
    const [inputText, setInputText] = useState('ปี 2026 ธุรกิจที่ไม่ใช้ AI จะหายไปจากตลาด');
    const [isRecording, setIsRecording] = useState(false);
    const [approvalStatus, setApprovalStatus] = useState<ApprovalStatus>('draft');
    const [focusMode, setFocusMode] = useState(false);
    const [aiConfidence, setAiConfidence] = useState(87);

    // AI Generated Content State
    const [hooks, setHooks] = useState(MOCK_HOOKS);
    const [coreMessage, setCoreMessage] = useState(MOCK_CORE_MESSAGE);
    const [output, setOutput] = useState(MOCK_OUTPUT);

    // AI Generation State
    const [isGenerating, setIsGenerating] = useState(false);
    const [generationError, setGenerationError] = useState<string | null>(null);

    // Voice Recognition
    const {
        isListening,
        transcript,
        interimTranscript,
        error: voiceError,
        isSupported: voiceSupported,
        startListening,
        stopListening,
        resetTranscript
    } = useVoiceRecognition('th-TH');

    const { audioLevel, isActive: audioActive, start: startAudio, stop: stopAudio } = useAudioVisualizer();

    // Schedule State
    const [showScheduleModal, setShowScheduleModal] = useState(false);
    const [scheduledDate, setScheduledDate] = useState('');
    const [scheduledTime, setScheduledTime] = useState('');

    // Data State
    const [currentContentId, setCurrentContentId] = useState<string | undefined>();
    const [contents, setContents] = useState<CEOContent[]>([]);
    const [loadingContents, setLoadingContents] = useState(false);
    const [saving, setSaving] = useState(false);
    const [showHistory, setShowHistory] = useState(true);
    const [saveMessage, setSaveMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

    // Load contents on mount
    const fetchContents = useCallback(async () => {
        setLoadingContents(true);
        try {
            const result = await listContents();
            if (result.success && result.data) {
                setContents(result.data);
            }
        } catch (error) {
            console.error('Failed to load contents:', error);
        }
        setLoadingContents(false);
    }, []);

    useEffect(() => {
        fetchContents();
    }, [fetchContents]);

    // Handlers
    const togglePlatform = useCallback((p: Platform) => {
        setPlatforms(prev => {
            const next = new Set(prev);
            if (next.has(p)) next.delete(p);
            else next.add(p);
            return next;
        });
    }, []);

    // AI Generation Handler
    const handleGenerateContent = useCallback(async () => {
        if (!inputText.trim()) {
            setGenerationError('กรุณาใส่ข้อความก่อน');
            return;
        }

        setIsGenerating(true);
        setGenerationError(null);

        try {
            const result = await generateContent({
                input_text: inputText,
                persona,
                objective,
                platforms: platformsToString(platforms),
                tone_calm: toneCalm,
                tone_safe: toneSafe,
            });

            if (result.success && result.data) {
                setHooks(result.data.hooks);
                setCoreMessage(result.data.coreMessage);
                setOutput(result.data.output);
                setAiConfidence(result.data.confidence || 85);
                setApprovalStatus('refined');
            } else {
                // Fallback to mock generation
                console.warn('AI generation failed, using mock:', result.error);
                const mockContent = generateContentMock({
                    input_text: inputText,
                    persona,
                    objective,
                    platforms: platformsToString(platforms),
                    tone_calm: toneCalm,
                    tone_safe: toneSafe,
                });
                setHooks(mockContent.hooks);
                setCoreMessage(mockContent.coreMessage);
                setOutput(mockContent.output);
                setAiConfidence(mockContent.confidence);
                setGenerationError('ใช้ Mock AI (n8n workflow ยังไม่พร้อม)');
            }
        } catch (error) {
            console.error('Generation error:', error);
            setGenerationError('เกิดข้อผิดพลาดในการสร้าง Content');
        }

        setIsGenerating(false);
    }, [inputText, persona, objective, platforms, toneCalm, toneSafe]);

    // Voice Recording Handlers
    const handleVoiceToggle = useCallback(() => {
        if (isListening) {
            stopListening();
            stopAudio();
            // Copy transcript to input
            if (transcript) {
                setInputText(prev => prev ? `${prev} ${transcript}` : transcript);
                resetTranscript();
            }
        } else {
            startListening();
            startAudio();
        }
    }, [isListening, transcript, startListening, stopListening, startAudio, stopAudio, resetTranscript]);

    // Schedule Handlers
    const handleSchedule = useCallback(() => {
        if (scheduledDate && scheduledTime) {
            const scheduledDateTime = new Date(`${scheduledDate}T${scheduledTime}`);
            console.log('Scheduled for:', scheduledDateTime.toISOString());
            setApprovalStatus('scheduled');
            setShowScheduleModal(false);
            setSaveMessage({ type: 'success', text: `กำหนดโพสต์: ${scheduledDateTime.toLocaleString('th-TH')}` });
            setTimeout(() => setSaveMessage(null), 3000);
        }
    }, [scheduledDate, scheduledTime]);

    const handleApprove = useCallback(() => {
        const flow: ApprovalStatus[] = ['draft', 'refined', 'approved', 'scheduled'];
        const idx = flow.indexOf(approvalStatus);
        if (idx < flow.length - 1) {
            setApprovalStatus(flow[idx + 1]);
        }
    }, [approvalStatus]);

    const handleSave = useCallback(async () => {
        setSaving(true);
        setSaveMessage(null);

        const contentData: CEOContent = {
            persona,
            objective,
            platforms: platformsToString(platforms),
            tone_calm: toneCalm,
            tone_safe: toneSafe,
            input_text: inputText,
            hook_calm: hooks.calm,
            hook_sharp: hooks.sharp,
            hook_insight: hooks.insight,
            core_main: coreMessage.main,
            core_support: coreMessage.support,
            core_standpoint: coreMessage.standpoint,
            output_script: output.script_30s,
            output_caption: output.caption,
            output_cta: output.cta_authority,
            status: approvalStatus,
        };

        try {
            const result = await saveContent(contentData);
            if (result.success) {
                setCurrentContentId(result.id);
                setSaveMessage({ type: 'success', text: 'บันทึกสำเร็จ!' });
                fetchContents(); // Refresh list
            } else {
                setSaveMessage({ type: 'error', text: result.error || 'บันทึกไม่สำเร็จ' });
            }
        } catch (error) {
            setSaveMessage({ type: 'error', text: 'เกิดข้อผิดพลาด' });
        }

        setSaving(false);
        setTimeout(() => setSaveMessage(null), 3000);
    }, [persona, objective, platforms, toneCalm, toneSafe, inputText, hooks, coreMessage, output, approvalStatus, fetchContents]);

    const handleLoadContent = useCallback((content: CEOContent) => {
        setCurrentContentId(content.id);
        setPersona(content.persona as Persona);
        setObjective(content.objective as ContentObjective);
        setPlatforms(stringToPlatforms<Platform>(content.platforms));
        setToneCalm(content.tone_calm);
        setToneSafe(content.tone_safe);
        setInputText(content.input_text);
        setHooks({
            calm: content.hook_calm || MOCK_HOOKS.calm,
            sharp: content.hook_sharp || MOCK_HOOKS.sharp,
            insight: content.hook_insight || MOCK_HOOKS.insight,
        });
        setCoreMessage({
            main: content.core_main || MOCK_CORE_MESSAGE.main,
            support: content.core_support || MOCK_CORE_MESSAGE.support,
            standpoint: content.core_standpoint || MOCK_CORE_MESSAGE.standpoint,
        });
        setOutput({
            script_30s: content.output_script || MOCK_OUTPUT.script_30s,
            script_60s: MOCK_OUTPUT.script_60s,
            caption: content.output_caption || MOCK_OUTPUT.caption,
            cta_soft: MOCK_OUTPUT.cta_soft,
            cta_authority: content.output_cta || MOCK_OUTPUT.cta_authority,
        });
        setApprovalStatus(content.status);
    }, []);

    const handleNewContent = useCallback(() => {
        setCurrentContentId(undefined);
        setPersona('visionary');
        setObjective('thought_leadership');
        setPlatforms(new Set(['linkedin']));
        setToneCalm(30);
        setToneSafe(40);
        setInputText('');
        setHooks(MOCK_HOOKS);
        setCoreMessage(MOCK_CORE_MESSAGE);
        setOutput(MOCK_OUTPUT);
        setApprovalStatus('draft');
    }, []);

    // Current date/time for "Today's Focus"
    const now = new Date();
    const dateStr = now.toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long' });

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-white flex flex-col">

            {/* ═══════════════════════════════════════════════════════════════════
          TOP BAR - Executive Command Bar
          ═══════════════════════════════════════════════════════════════════ */}
            <header className="sticky top-0 z-40 border-b border-white/5 bg-slate-950/80 backdrop-blur-xl">
                <div className="flex items-center justify-between px-6 py-4">

                    {/* Left - Branding */}
                    <div className="flex items-center gap-4">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-pink-500 to-pink-600 flex items-center justify-center shadow-lg shadow-pink-500/25">
                                <Brain className="w-5 h-5 text-white" />
                            </div>
                            <div>
                                <h1 className="text-lg font-bold tracking-tight">CEO Content Studio</h1>
                                <div className="flex items-center gap-2 text-xs">
                                    <span className="flex items-center gap-1 text-pink-400">
                                        <span className="w-1.5 h-1.5 rounded-full bg-pink-400 animate-pulse" />
                                        Thinking Mode
                                    </span>
                                    {currentContentId && (
                                        <span className="text-slate-500">• ID: {currentContentId.slice(0, 8)}</span>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* New Content Button */}
                        <button
                            onClick={handleNewContent}
                            className="flex items-center gap-2 px-3 py-1.5 bg-white/5 hover:bg-white/10 rounded-lg border border-white/10 text-sm text-slate-300 transition-all"
                        >
                            <Plus className="w-4 h-4" />
                            New
                        </button>
                    </div>

                    {/* Center - Persona Selector */}
                    <PersonaSelector selected={persona} onSelect={setPersona} />

                    {/* Right - Today's Focus & Time */}
                    <div className="flex items-center gap-4">
                        {/* Save Button */}
                        <button
                            onClick={handleSave}
                            disabled={saving}
                            className={`flex items-center gap-2 px-4 py-2 rounded-xl font-medium transition-all ${saving
                                ? 'bg-slate-700 text-slate-400 cursor-not-allowed'
                                : 'bg-pink-500 hover:bg-pink-600 text-white shadow-lg shadow-pink-500/25'
                                }`}
                        >
                            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                            {saving ? 'Saving...' : 'Save'}
                        </button>

                        {/* Save Message */}
                        {saveMessage && (
                            <div className={`px-3 py-1.5 rounded-lg text-sm ${saveMessage.type === 'success'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-red-500/20 text-red-300'
                                }`}>
                                {saveMessage.text}
                            </div>
                        )}

                        <div className="text-right">
                            <div className="text-xs text-slate-400">Today's Focus</div>
                            <div className="text-sm font-medium text-white">{dateStr}</div>
                        </div>
                        <div className="flex items-center gap-2 px-3 py-2 bg-white/5 rounded-xl border border-white/10">
                            <Clock className="w-4 h-4 text-slate-400" />
                            <span className="text-sm font-mono text-slate-300">
                                {now.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}
                            </span>
                        </div>
                        <button
                            onClick={() => setFocusMode(!focusMode)}
                            className="p-2 hover:bg-white/10 rounded-lg transition-colors"
                            title={focusMode ? 'Exit Focus Mode' : 'Enter Focus Mode'}
                        >
                            {focusMode ? <Eye className="w-5 h-5 text-pink-400" /> : <EyeOff className="w-5 h-5 text-slate-400" />}
                        </button>
                        <button
                            onClick={() => setShowHistory(!showHistory)}
                            className={`p-2 rounded-lg transition-colors ${showHistory ? 'bg-pink-500/20 text-pink-400' : 'hover:bg-white/10 text-slate-400'}`}
                            title="Toggle History"
                        >
                            <History className="w-5 h-5" />
                        </button>
                    </div>
                </div>
            </header>

            {/* ═══════════════════════════════════════════════════════════════════
          MAIN LAYOUT - Left Panel + Work Area + History
          ═══════════════════════════════════════════════════════════════════ */}
            <div className="flex flex-1 overflow-hidden">

                {/* ─────────────────────────────────────────────────────────────────
            LEFT PANEL - Strategic Controls
            ───────────────────────────────────────────────────────────────── */}
                <aside className={`w-80 border-r border-white/5 p-6 space-y-6 overflow-y-auto transition-all ${focusMode ? 'hidden' : ''}`}>

                    {/* Content Objective */}
                    <div className="space-y-3">
                        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                            <Target className="w-3 h-3" /> Content Objective
                        </h3>
                        <div className="space-y-2">
                            {(Object.entries(OBJECTIVES) as [ContentObjective, typeof OBJECTIVES.thought_leadership][]).map(([key, obj]) => (
                                <button
                                    key={key}
                                    onClick={() => setObjective(key)}
                                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border transition-all text-left
                    ${objective === key
                                            ? 'bg-pink-500/20 border-pink-500/50 text-white'
                                            : 'bg-white/5 border-white/5 text-slate-400 hover:bg-white/10 hover:text-white'}`}
                                >
                                    <span className="text-lg">{obj.icon}</span>
                                    <span className="text-sm font-medium">{obj.label}</span>
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Platform Selector */}
                    <div className="space-y-3">
                        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                            <MessageSquare className="w-3 h-3" /> Platforms
                        </h3>
                        <div className="grid grid-cols-2 gap-2">
                            {(Object.entries(PLATFORMS) as [Platform, typeof PLATFORMS.linkedin][]).map(([key, plat]) => {
                                const Icon = plat.icon;
                                const isActive = platforms.has(key);
                                return (
                                    <button
                                        key={key}
                                        onClick={() => togglePlatform(key)}
                                        className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border transition-all
                      ${isActive
                                                ? `${plat.color} border-transparent text-white shadow-lg`
                                                : 'bg-white/5 border-white/10 text-slate-400 hover:bg-white/10'}`}
                                    >
                                        <Icon className="w-4 h-4" />
                                        <span className="text-xs font-medium">{plat.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Tone Sliders */}
                    <div className="space-y-4">
                        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                            <Volume2 className="w-3 h-3" /> Tone Control
                        </h3>
                        <ToneSlider
                            label="Voice Style"
                            leftLabel="Calm"
                            rightLabel="Sharp"
                            value={toneCalm}
                            onChange={setToneCalm}
                        />
                        <ToneSlider
                            label="Risk Level"
                            leftLabel="Safe"
                            rightLabel="Bold"
                            value={toneSafe}
                            onChange={setToneSafe}
                        />
                    </div>

                    {/* Forbidden Zone */}
                    <div className="space-y-3">
                        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                            <Shield className="w-3 h-3" /> Brand Safety
                        </h3>
                        <GlassCard className="p-4 space-y-2">
                            {FORBIDDEN_ITEMS.map((item) => (
                                <div key={item.id} className="flex items-center gap-3 text-sm">
                                    <div className="w-5 h-5 rounded bg-red-500/20 flex items-center justify-center">
                                        <X className="w-3 h-3 text-red-400" />
                                    </div>
                                    <span className="text-slate-300">{item.label}</span>
                                </div>
                            ))}
                        </GlassCard>
                    </div>
                </aside>

                {/* ─────────────────────────────────────────────────────────────────
            MAIN WORK AREA
            ───────────────────────────────────────────────────────────────── */}
                <main className="flex-1 p-6 space-y-6 overflow-y-auto">

                    {/* CEO Input Zone */}
                    <GlassCard className="p-6">
                        {/* Tab Navigation */}
                        <div className="flex items-center gap-1 mb-4 p-1 bg-white/5 rounded-xl w-fit">
                            {[
                                { key: 'text', label: 'Text', icon: Edit3 },
                                { key: 'voice', label: 'Voice', icon: Mic },
                                { key: 'context', label: 'Context', icon: Paperclip }
                            ].map((tab) => {
                                const Icon = tab.icon;
                                return (
                                    <button
                                        key={tab.key}
                                        onClick={() => setInputTab(tab.key as InputTab)}
                                        className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all
                      ${inputTab === tab.key
                                                ? 'bg-white/10 text-white shadow-sm'
                                                : 'text-slate-400 hover:text-white'}`}
                                    >
                                        <Icon className="w-4 h-4" />
                                        {tab.label}
                                    </button>
                                );
                            })}
                        </div>

                        {/* Input Content */}
                        {inputTab === 'text' && (
                            <div className="space-y-4">
                                <textarea
                                    value={inputText}
                                    onChange={(e) => setInputText(e.target.value)}
                                    placeholder="พิมพ์ความคิดหรือ insight ที่ต้องการแชร์..."
                                    className="w-full h-32 bg-white/5 border border-white/10 rounded-xl p-4 text-lg text-white placeholder-slate-500 resize-none focus:outline-none focus:border-pink-500/50 focus:ring-1 focus:ring-pink-500/20 transition-all"
                                />
                                {generationError && (
                                    <div className="flex items-center gap-2 px-3 py-2 bg-amber-500/10 border border-amber-500/20 rounded-lg">
                                        <AlertTriangle className="w-4 h-4 text-amber-400" />
                                        <span className="text-sm text-amber-300">{generationError}</span>
                                    </div>
                                )}
                                <div className="flex justify-end">
                                    <button
                                        onClick={handleGenerateContent}
                                        disabled={isGenerating || !inputText.trim()}
                                        className={`flex items-center gap-2 px-4 py-2 rounded-xl text-white font-medium shadow-lg transition-all ${isGenerating || !inputText.trim()
                                            ? 'bg-slate-600 cursor-not-allowed opacity-50'
                                            : 'bg-pink-500 hover:bg-pink-600 shadow-pink-500/25'
                                            }`}
                                    >
                                        {isGenerating ? (
                                            <>
                                                <Loader2 className="w-4 h-4 animate-spin" />
                                                กำลังสร้าง...
                                            </>
                                        ) : (
                                            <>
                                                <Sparkles className="w-4 h-4" />
                                                Generate Content
                                            </>
                                        )}
                                    </button>
                                </div>
                            </div>
                        )}

                        {inputTab === 'voice' && (
                            <div className="flex flex-col items-center justify-center py-8 space-y-6">
                                {!voiceSupported ? (
                                    <div className="text-center text-slate-400">
                                        <MicOff className="w-12 h-12 mx-auto mb-3 opacity-50" />
                                        <p>Browser ไม่รองรับ Speech Recognition</p>
                                        <p className="text-xs mt-1">กรุณาใช้ Chrome หรือ Edge</p>
                                    </div>
                                ) : (
                                    <>
                                        {/* Mic Button with Audio Visualization */}
                                        <div className="relative">
                                            <button
                                                onClick={handleVoiceToggle}
                                                className={`w-24 h-24 rounded-full flex items-center justify-center transition-all relative z-10
                                                    ${isListening
                                                        ? 'bg-red-500 shadow-lg shadow-red-500/50'
                                                        : 'bg-white/10 hover:bg-white/20 border border-white/20'}`}
                                            >
                                                {isListening ? (
                                                    <MicOff className="w-10 h-10 text-white" />
                                                ) : (
                                                    <Mic className="w-10 h-10 text-slate-300" />
                                                )}
                                            </button>
                                            {/* Audio Level Ring */}
                                            {isListening && (
                                                <div
                                                    className="absolute inset-0 rounded-full border-4 border-red-400 animate-ping opacity-30"
                                                    style={{ transform: `scale(${1 + audioLevel * 0.5})` }}
                                                />
                                            )}
                                        </div>

                                        {/* Status Text */}
                                        <p className="text-sm text-slate-400">
                                            {isListening ? '🎤 กำลังฟัง... กดเพื่อหยุด' : 'กดเพื่อเริ่มบันทึกเสียง (ภาษาไทย)'}
                                        </p>

                                        {/* Voice Error */}
                                        {voiceError && (
                                            <div className="flex items-center gap-2 px-3 py-2 bg-red-500/10 border border-red-500/20 rounded-lg">
                                                <AlertTriangle className="w-4 h-4 text-red-400" />
                                                <span className="text-sm text-red-300">{voiceError}</span>
                                            </div>
                                        )}

                                        {/* Transcript Display */}
                                        {(transcript || interimTranscript) && (
                                            <div className="w-full max-w-xl space-y-2">
                                                <div className="text-xs text-slate-500 uppercase tracking-wider">Transcript:</div>
                                                <div className="p-4 bg-white/5 border border-white/10 rounded-xl text-white">
                                                    {transcript}
                                                    <span className="text-slate-400 italic">{interimTranscript}</span>
                                                </div>
                                                <div className="flex gap-2 justify-end">
                                                    <button
                                                        onClick={() => {
                                                            setInputText(prev => prev ? `${prev} ${transcript}` : transcript);
                                                            resetTranscript();
                                                            setInputTab('text');
                                                        }}
                                                        className="flex items-center gap-2 px-3 py-1.5 bg-pink-500/20 hover:bg-pink-500/30 text-pink-300 rounded-lg text-sm transition-colors"
                                                    >
                                                        <Copy className="w-3 h-3" />
                                                        ใช้ข้อความนี้
                                                    </button>
                                                    <button
                                                        onClick={resetTranscript}
                                                        className="flex items-center gap-2 px-3 py-1.5 bg-white/5 hover:bg-white/10 text-slate-400 rounded-lg text-sm transition-colors"
                                                    >
                                                        <RotateCcw className="w-3 h-3" />
                                                        ล้าง
                                                    </button>
                                                </div>
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>
                        )}

                        {inputTab === 'context' && (
                            <div className="space-y-4">
                                <div className="border-2 border-dashed border-white/10 rounded-xl p-8 text-center hover:border-pink-500/30 transition-colors cursor-pointer">
                                    <Paperclip className="w-8 h-8 mx-auto text-slate-500 mb-3" />
                                    <p className="text-sm text-slate-400">ลากไฟล์มาวาง หรือคลิกเพื่อเลือก</p>
                                    <p className="text-xs text-slate-500 mt-1">รองรับ: Report, News, Meeting Notes</p>
                                </div>
                            </div>
                        )}
                    </GlassCard>

                    {/* AI Thought Preview - 3 Column */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                        {/* Column A - Hook */}
                        <GlassCard className="p-5">
                            <ThoughtBlock
                                title="Hook Options"
                                items={[
                                    { label: '🌊 Calm Hook', content: hooks.calm, key: 'calm' },
                                    { label: '⚡ Sharp Hook', content: hooks.sharp, key: 'sharp' },
                                    { label: '📊 Insight Hook', content: hooks.insight, key: 'insight' }
                                ]}
                                onEdit={(key, value) => setHooks(prev => ({ ...prev, [key]: value }))}
                            />
                        </GlassCard>

                        {/* Column B - Core Message */}
                        <GlassCard className="p-5">
                            <ThoughtBlock
                                title="Core Message"
                                items={[
                                    { label: 'Main Thought', content: coreMessage.main, key: 'main' },
                                    { label: 'Supporting Reason', content: coreMessage.support, key: 'support' },
                                    { label: 'CEO Standpoint', content: coreMessage.standpoint, key: 'standpoint' }
                                ]}
                                onEdit={(key, value) => setCoreMessage(prev => ({ ...prev, [key]: value }))}
                            />
                        </GlassCard>

                        {/* Column C - Output */}
                        <GlassCard className="p-5">
                            <ThoughtBlock
                                title="Output"
                                items={[
                                    { label: '🎬 Script 30s', content: output.script_30s, key: 'script_30s' },
                                    { label: '📝 Caption', content: output.caption, key: 'caption' },
                                    { label: '👆 CTA (Authority)', content: output.cta_authority, key: 'cta_authority' }
                                ]}
                                onEdit={(key, value) => setOutput(prev => ({ ...prev, [key]: value }))}
                            />
                        </GlassCard>
                    </div>

                    {/* Approval Flow */}
                    <GlassCard className="p-5">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-4">
                                <StatusBadge status={approvalStatus} />

                                {/* Status Flow Indicator */}
                                <div className="flex items-center gap-1">
                                    {(['draft', 'refined', 'approved', 'scheduled'] as ApprovalStatus[]).map((s, idx) => (
                                        <React.Fragment key={s}>
                                            <div className={`w-2 h-2 rounded-full transition-all ${approvalStatus === s ? 'bg-pink-500 scale-125' :
                                                (['draft', 'refined', 'approved', 'scheduled'].indexOf(approvalStatus) > idx ? 'bg-pink-500/50' : 'bg-white/20')
                                                }`} />
                                            {idx < 3 && <div className="w-8 h-0.5 bg-white/10" />}
                                        </React.Fragment>
                                    ))}
                                </div>
                            </div>

                            <div className="flex items-center gap-3">
                                <ApprovalButton
                                    icon={RotateCcw}
                                    label="Regenerate"
                                    onClick={handleGenerateContent}
                                    loading={isGenerating}
                                />
                                <ApprovalButton
                                    icon={Calendar}
                                    label="Schedule"
                                    variant="primary"
                                    onClick={() => setShowScheduleModal(true)}
                                    disabled={approvalStatus === 'draft'}
                                />
                                <ApprovalButton
                                    icon={Check}
                                    label={approvalStatus === 'scheduled' ? 'Published' : 'Approve'}
                                    variant="success"
                                    onClick={handleApprove}
                                    disabled={approvalStatus === 'scheduled'}
                                />
                            </div>
                        </div>
                    </GlassCard>
                </main>

                {/* ─────────────────────────────────────────────────────────────────
            RIGHT PANEL - Content History
            ───────────────────────────────────────────────────────────────── */}
                {showHistory && !focusMode && (
                    <ContentHistorySidebar
                        contents={contents}
                        loading={loadingContents}
                        onLoad={handleLoadContent}
                        onRefresh={fetchContents}
                        selectedId={currentContentId}
                    />
                )}
            </div>

            {/* ═══════════════════════════════════════════════════════════════════
          BOTTOM BAR - AI Transparency
          ═══════════════════════════════════════════════════════════════════ */}
            <footer className="sticky bottom-0 border-t border-white/5 bg-slate-950/90 backdrop-blur-xl px-6 py-3">
                <div className="flex items-center justify-between">

                    {/* AI Confidence */}
                    <div className="flex items-center gap-6">
                        <div className="flex items-center gap-3">
                            <div className="flex items-center gap-2">
                                <Brain className="w-4 h-4 text-pink-400" />
                                <span className="text-xs text-slate-400">AI Confidence</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <div className="w-24 h-2 bg-white/10 rounded-full overflow-hidden">
                                    <div
                                        className="h-full bg-gradient-to-r from-pink-500 to-pink-400 rounded-full transition-all"
                                        style={{ width: `${aiConfidence}%` }}
                                    />
                                </div>
                                <span className="text-sm font-bold text-white">{aiConfidence}%</span>
                            </div>
                        </div>

                        {/* Memory Used */}
                        <div className="flex items-center gap-2 px-3 py-1.5 bg-white/5 rounded-lg">
                            <TrendingUp className="w-3 h-3 text-emerald-400" />
                            <span className="text-xs text-slate-400">Memory: <span className="text-white">Sales Q4, Brand Guide</span></span>
                        </div>

                        {/* Warning */}
                        <div className="flex items-center gap-2 px-3 py-1.5 bg-amber-500/10 rounded-lg border border-amber-500/20">
                            <AlertTriangle className="w-3 h-3 text-amber-400" />
                            <span className="text-xs text-amber-300">Similar topic posted 2 weeks ago</span>
                        </div>
                    </div>

                    {/* Version History */}
                    <button className="flex items-center gap-2 px-3 py-1.5 bg-white/5 hover:bg-white/10 rounded-lg transition-colors">
                        <History className="w-4 h-4 text-slate-400" />
                        <span className="text-xs text-slate-400">Version History</span>
                    </button>
                </div>
            </footer>

            {/* Schedule Modal */}
            <ScheduleModal
                isOpen={showScheduleModal}
                onClose={() => setShowScheduleModal(false)}
                scheduledDate={scheduledDate}
                scheduledTime={scheduledTime}
                onDateChange={setScheduledDate}
                onTimeChange={setScheduledTime}
                onSchedule={handleSchedule}
                platforms={platforms}
            />
        </div>
    );
}
