import type { User } from "firebase/auth";
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  orderBy,
  where,
  updateDoc,
  increment,
  serverTimestamp,
  type Timestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { COL } from "@/lib/collections";

export type MarketingChannel = "facebook" | "line" | "google" | "other";
export type LeadStatus = "new" | "contacted" | "qualified" | "converted" | "lost";

export type MarketingCampaign = {
  id: string;
  name: string;
  channel: MarketingChannel;
  startDate: Timestamp;
  endDate?: Timestamp;
  budget: number;
  spent: number;
  reach: number;
  clicks: number;
  leads: number;
  conversions: number;
  isActive: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
  createdBy?: {
    uid: string;
    displayName?: string | null;
    email?: string | null;
  };
};

// Alias for Campaign (used in marketing page)
export type Campaign = {
  id: string;
  name: string;
  platform: string;
  budget: number;
  reach: number;
  clicks: number;
  leads: number;
  orders: number;
  revenue: number;
  roi: number;
  status: string;
  createdAt?: Timestamp;
};

export type MarketingLead = {
  id: string;
  campaignId?: string;
  campaignName?: string;
  channel: MarketingChannel;
  name: string;
  phone?: string;
  email?: string;
  lineId?: string;
  status: LeadStatus;
  notes?: string;
  convertedToOrderId?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
};

export type CreateCampaignInput = {
  name: string;
  channel: MarketingChannel;
  startDate: Date;
  endDate?: Date;
  budget: number;
  user: User;
};

export type CreateLeadInput = {
  campaignId?: string;
  campaignName?: string;
  channel: MarketingChannel;
  name: string;
  phone?: string;
  email?: string;
  lineId?: string;
  notes?: string;
};

export async function createCampaign(input: CreateCampaignInput) {
  if (!input.name?.trim()) throw new Error("กรุณาใส่ชื่อแคมเปญ");
  if (!input.channel) throw new Error("กรุณาเลือกช่องทาง");
  if (input.budget <= 0) throw new Error("งบประมาณต้องมากกว่า 0");

  const ref = await addDoc(collection(db, COL.marketingCampaigns), {
    name: input.name.trim(),
    channel: input.channel,
    startDate: input.startDate,
    endDate: input.endDate || null,
    budget: input.budget,
    spent: 0,
    reach: 0,
    clicks: 0,
    leads: 0,
    conversions: 0,
    isActive: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    createdBy: {
      uid: input.user.uid,
      displayName: input.user.displayName ?? null,
      email: input.user.email ?? null,
    },
  });

  return ref.id;
}

export async function createLead(input: CreateLeadInput) {
  if (!input.name?.trim()) throw new Error("กรุณาใส่ชื่อ Lead");
  if (!input.channel) throw new Error("กรุณาเลือกช่องทาง");

  const ref = await addDoc(collection(db, COL.marketingLeads), {
    campaignId: input.campaignId || "",
    campaignName: input.campaignName || "",
    channel: input.channel,
    name: input.name.trim(),
    phone: input.phone?.trim() || "",
    email: input.email?.trim() || "",
    lineId: input.lineId?.trim() || "",
    status: "new" as LeadStatus,
    notes: input.notes?.trim() || "",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Update campaign leads count if campaignId exists
  if (input.campaignId) {
    const campaignRef = doc(db, COL.marketingCampaigns, input.campaignId);
    const campaignSnap = await getDoc(campaignRef);
    if (campaignSnap.exists()) {
      const currentLeads = campaignSnap.data().leads || 0;
      await updateDoc(campaignRef, {
        leads: currentLeads + 1,
        updatedAt: serverTimestamp(),
      });
    }
  }

  return ref.id;
}

export async function updateCampaignMetrics(
  campaignId: string,
  metrics: {
    reach?: number;
    clicks?: number;
    leads?: number;
    conversions?: number;
    spent?: number;
  }
) {
  const ref = doc(db, COL.marketingCampaigns, campaignId);
  const updates: Record<string, any> = {
    updatedAt: serverTimestamp(),
  };

  if (metrics.reach !== undefined) updates.reach = metrics.reach;
  if (metrics.clicks !== undefined) updates.clicks = metrics.clicks;
  if (metrics.leads !== undefined) updates.leads = metrics.leads;
  if (metrics.conversions !== undefined) updates.conversions = metrics.conversions;
  if (metrics.spent !== undefined) updates.spent = metrics.spent;

  await updateDoc(ref, updates);
}

export async function updateLeadStatus(leadId: string, status: LeadStatus, orderId?: string) {
  const ref = doc(db, COL.marketingLeads, leadId);
  const updates: Record<string, any> = {
    status,
    updatedAt: serverTimestamp(),
  };

  if (orderId) {
    updates.convertedToOrderId = orderId;
    if (status === "converted") {
      // Update campaign conversions count
      const leadSnap = await getDoc(ref);
      const leadData = leadSnap.data();
      if (leadData?.campaignId) {
        const campaignRef = doc(db, COL.marketingCampaigns, leadData.campaignId);
        const campaignSnap = await getDoc(campaignRef);
        if (campaignSnap.exists()) {
          const currentConversions = campaignSnap.data().conversions || 0;
          await updateDoc(campaignRef, {
            conversions: currentConversions + 1,
            updatedAt: serverTimestamp(),
          });
        }
      }
    }
  }

  await updateDoc(ref, updates);
}

export function getChannelLabel(channel: MarketingChannel): string {
  const labels: Record<MarketingChannel, string> = {
    facebook: "Facebook Ads",
    line: "LINE OA",
    google: "Google Search",
    other: "อื่นๆ",
  };
  return labels[channel] || channel;
}

export function getLeadStatusLabel(status: LeadStatus): string {
  const labels: Record<LeadStatus, string> = {
    new: "ใหม่",
    contacted: "ติดต่อแล้ว",
    qualified: "มีคุณสมบัติ",
    converted: "แปลงเป็นออเดอร์",
    lost: "สูญหาย",
  };
  return labels[status] || status;
}

// ประเภทของงานการตลาด
export type TaskType = "Graphic" | "Video" | "Content" | "Ads";

// สถานะของงาน
export type TaskStatus = "Draft" | "Pending_Review" | "Revision_Needed" | "Approved" | "Published";

export interface MarketingTask {
  id?: string;
  title: string;
  description: string;
  taskType: TaskType;
  status: TaskStatus;
  assigneeId: string; // ใครทำ (Graphic/Editor/Content)
  assigneeName: string;
  attachmentUrl?: string; // ลิงก์งาน (Google Drive/Canva/Dropbox)
  feedback?: string;      // คำแนะนำจาก Management
  deadline: any;
  createdAt: any;
  approvedAt?: any;
  approvedBy?: string;
}

/**
 * ฟังก์ชันสำหรับสร้างใบสั่งงานใหม่ (Task)
 */
export async function createMarketingTask(input: {
  title: string;
  description: string;
  taskType: TaskType;
  assigneeId: string;
  assigneeName: string;
  deadline: Date;
  referenceUrl?: string;
  user: User;
}) {
  if (!input.title?.trim()) throw new Error("กรุณาใส่หัวข้องาน");
  if (!input.assigneeId) throw new Error("กรุณาเลือกผู้รับผิดชอบ");

  const ref = await addDoc(collection(db, COL.marketingTasks || "kna_marketing_tasks"), {
    title: input.title.trim(),
    description: input.description || "",
    taskType: input.taskType,
    status: "Draft" as TaskStatus,
    assigneeId: input.assigneeId,
    assigneeName: input.assigneeName,
    deadline: input.deadline,
    referenceUrl: input.referenceUrl || "",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    createdBy: {
      uid: input.user.uid,
      displayName: input.user.displayName,
    }
  });

  return ref.id;
}

/**
 * ฟังก์ชันสำหรับทีมงานส่งผลงาน (แนบลิงก์)
 */
export async function submitTaskForReview(taskId: string, attachmentUrl: string) {
  if (!attachmentUrl.trim()) throw new Error("กรุณาแนบลิงก์ผลงาน");

  const ref = doc(db, COL.marketingTasks || "kna_marketing_tasks", taskId);
  await updateDoc(ref, {
    attachmentUrl: attachmentUrl,
    status: "Pending_Review" as TaskStatus,
    updatedAt: serverTimestamp(),
  });
}

/**
 * ฟังก์ชันสำหรับผู้บริหารตรวจงาน (อนุมัติ หรือ สั่งแก้ไข)
 */
export async function reviewMarketingTask(
  taskId: string,
  status: "Approved" | "Revision_Needed",
  feedback: string,
  managerName: string
) {
  const ref = doc(db, COL.marketingTasks || "kna_marketing_tasks", taskId);
  const updates: any = {
    status: status as TaskStatus,
    feedback: feedback || "",
    updatedAt: serverTimestamp(),
  };

  if (status === "Approved") {
    updates.approvedAt = serverTimestamp();
    updates.approvedBy = managerName;
  }

  await updateDoc(ref, updates);
}

/**
 * Helper สำหรับแสดงชื่อสถานะภาษาไทย
 */
export function getTaskStatusLabel(status: TaskStatus): string {
  const labels: Record<TaskStatus, string> = {
    Draft: "รอดำเนินการ",
    Pending_Review: "รออนุมัติ",
    Revision_Needed: "ต้องแก้ไข",
    Approved: "อนุมัติแล้ว",
    Published: "เผยแพร่แล้ว",
  };
  return labels[status] || status;
}

// --- Seed Sample Campaigns ---

export async function seedCampaigns() {
  const sampleCampaigns: Omit<Campaign, 'id' | 'createdAt'>[] = [
    {
      name: "โปรโมชั่นปีใหม่ 2024",
      platform: "Facebook",
      budget: 50000,
      reach: 150000,
      clicks: 4500,
      leads: 320,
      orders: 45,
      revenue: 180000,
      roi: 3.6,
      status: "Active",
    },
    {
      name: "TikTok Challenge สินค้าใหม่",
      platform: "TikTok",
      budget: 30000,
      reach: 250000,
      clicks: 8000,
      leads: 450,
      orders: 28,
      revenue: 84000,
      roi: 2.8,
      status: "Active",
    },
    {
      name: "LINE OA ดูแลลูกค้าเก่า",
      platform: "LINE",
      budget: 15000,
      reach: 35000,
      clicks: 2100,
      leads: 180,
      orders: 35,
      revenue: 105000,
      roi: 7.0,
      status: "Active",
    },
    {
      name: "แคมเปญ Q3 2024",
      platform: "Facebook",
      budget: 40000,
      reach: 120000,
      clicks: 3600,
      leads: 200,
      orders: 22,
      revenue: 66000,
      roi: 1.65,
      status: "Ended",
    },
  ];

  for (const campaign of sampleCampaigns) {
    await addDoc(collection(db, COL.marketingCampaigns), {
      ...campaign,
      createdAt: serverTimestamp(),
    });
  }
}
