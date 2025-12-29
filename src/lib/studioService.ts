import {
    collection,
    doc,
    addDoc,
    updateDoc,
    deleteDoc,
    serverTimestamp,
    query,
    orderBy,
    where,
    Timestamp,
} from "firebase/firestore";
import { db } from "./firebase";
import { COL } from "./collections";

// --- Types ---

export type ProjectStatus = "planning" | "active" | "review" | "completed" | "archived";
export type TaskStatus = "idea" | "in_progress" | "review" | "completed";
export type Priority = "low" | "medium" | "high" | "urgent";
export type AssetType = "image" | "video" | "document" | "audio" | "other";
export type ReviewStatus = "pending" | "approved" | "rejected" | "revision";

export interface StudioProject {
    id: string;
    title: string;
    description: string;
    status: ProjectStatus;
    priority: Priority;
    color: string;
    ownerId: string;
    ownerName: string;
    teamIds: string[];
    deadline?: Timestamp;
    createdAt: Timestamp;
    updatedAt: Timestamp;
    taskCount?: number;
    completedTaskCount?: number;
}

export interface StudioTask {
    id: string;
    projectId: string;
    projectTitle?: string;
    title: string;
    description: string;
    status: TaskStatus;
    priority: Priority;
    assigneeId: string;
    assigneeName: string;
    dueDate?: Timestamp;
    attachments: string[];
    tags: string[];
    order: number;
    createdAt: Timestamp;
    updatedAt: Timestamp;
}

export interface StudioAsset {
    id: string;
    projectId: string;
    taskId?: string;
    name: string;
    type: AssetType;
    url: string;
    thumbnailUrl?: string;
    size: number;
    tags: string[];
    version: number;
    uploadedBy: string;
    uploadedByName: string;
    createdAt: Timestamp;
}

export interface StudioReview {
    id: string;
    taskId: string;
    taskTitle: string;
    projectId: string;
    status: ReviewStatus;
    reviewerId: string;
    reviewerName: string;
    feedback: string;
    checklist: { label: string; checked: boolean }[];
    createdAt: Timestamp;
    updatedAt: Timestamp;
}

export interface StudioComment {
    id: string;
    taskId: string;
    assetId?: string;
    userId: string;
    userName: string;
    content: string;
    pinX?: number; // For pin-point comments
    pinY?: number;
    createdAt: Timestamp;
}

// --- Project Operations ---

export async function createProject(input: {
    title: string;
    description?: string;
    priority?: Priority;
    color?: string;
    ownerId: string;
    ownerName: string;
    deadline?: Date;
}): Promise<string> {
    const docRef = await addDoc(collection(db, COL.studioProjects), {
        title: input.title,
        description: input.description || "",
        status: "planning" as ProjectStatus,
        priority: input.priority || "medium",
        color: input.color || "#6366f1",
        ownerId: input.ownerId,
        ownerName: input.ownerName,
        teamIds: [input.ownerId],
        deadline: input.deadline ? Timestamp.fromDate(input.deadline) : null,
        taskCount: 0,
        completedTaskCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
    });
    return docRef.id;
}

export async function updateProject(
    projectId: string,
    data: Partial<StudioProject>
): Promise<void> {
    const ref = doc(db, COL.studioProjects, projectId);
    await updateDoc(ref, {
        ...data,
        updatedAt: serverTimestamp(),
    });
}

export async function deleteProject(projectId: string): Promise<void> {
    await deleteDoc(doc(db, COL.studioProjects, projectId));
}

// --- Task Operations ---

export async function createTask(input: {
    projectId: string;
    projectTitle?: string;
    title: string;
    description?: string;
    status?: TaskStatus;
    priority?: Priority;
    assigneeId: string;
    assigneeName: string;
    dueDate?: Date;
    order?: number;
}): Promise<string> {
    const docRef = await addDoc(collection(db, COL.studioTasks), {
        projectId: input.projectId,
        projectTitle: input.projectTitle || "",
        title: input.title,
        description: input.description || "",
        status: input.status || "idea",
        priority: input.priority || "medium",
        assigneeId: input.assigneeId,
        assigneeName: input.assigneeName,
        dueDate: input.dueDate ? Timestamp.fromDate(input.dueDate) : null,
        attachments: [],
        tags: [],
        order: input.order || 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
    });
    return docRef.id;
}

export async function updateTask(
    taskId: string,
    data: Partial<StudioTask>
): Promise<void> {
    const ref = doc(db, COL.studioTasks, taskId);
    await updateDoc(ref, {
        ...data,
        updatedAt: serverTimestamp(),
    });
}

export async function deleteTask(taskId: string): Promise<void> {
    await deleteDoc(doc(db, COL.studioTasks, taskId));
}

// --- Asset Operations ---

export async function createAsset(input: {
    projectId: string;
    taskId?: string;
    name: string;
    type: AssetType;
    url: string;
    thumbnailUrl?: string;
    size: number;
    uploadedBy: string;
    uploadedByName: string;
    tags?: string[];
}): Promise<string> {
    const docRef = await addDoc(collection(db, COL.studioAssets), {
        projectId: input.projectId,
        taskId: input.taskId || null,
        name: input.name,
        type: input.type,
        url: input.url,
        thumbnailUrl: input.thumbnailUrl || null,
        size: input.size,
        tags: input.tags || [],
        version: 1,
        uploadedBy: input.uploadedBy,
        uploadedByName: input.uploadedByName,
        createdAt: serverTimestamp(),
    });
    return docRef.id;
}

// --- Review Operations ---

export async function createReview(input: {
    taskId: string;
    taskTitle: string;
    projectId: string;
    reviewerId: string;
    reviewerName: string;
    checklist?: { label: string; checked: boolean }[];
}): Promise<string> {
    const docRef = await addDoc(collection(db, COL.studioReviews), {
        taskId: input.taskId,
        taskTitle: input.taskTitle,
        projectId: input.projectId,
        status: "pending" as ReviewStatus,
        reviewerId: input.reviewerId,
        reviewerName: input.reviewerName,
        feedback: "",
        checklist: input.checklist || [
            { label: "ตรวจสอบความถูกต้อง", checked: false },
            { label: "ตรวจสอบคุณภาพ", checked: false },
            { label: "ตรวจสอบ Brand Guideline", checked: false },
        ],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
    });
    return docRef.id;
}

export async function updateReview(
    reviewId: string,
    data: Partial<StudioReview>
): Promise<void> {
    const ref = doc(db, COL.studioReviews, reviewId);
    await updateDoc(ref, {
        ...data,
        updatedAt: serverTimestamp(),
    });
}

// --- Comment Operations ---

export async function addComment(input: {
    taskId: string;
    assetId?: string;
    userId: string;
    userName: string;
    content: string;
    pinX?: number;
    pinY?: number;
}): Promise<string> {
    const docRef = await addDoc(collection(db, COL.studioComments), {
        taskId: input.taskId,
        assetId: input.assetId || null,
        userId: input.userId,
        userName: input.userName,
        content: input.content,
        pinX: input.pinX || null,
        pinY: input.pinY || null,
        createdAt: serverTimestamp(),
    });
    return docRef.id;
}

// --- Query Helpers ---

export function getProjectsQuery() {
    return query(
        collection(db, COL.studioProjects),
        orderBy("createdAt", "desc")
    );
}

export function getTasksByProjectQuery(projectId: string) {
    return query(
        collection(db, COL.studioTasks),
        where("projectId", "==", projectId),
        orderBy("order", "asc")
    );
}

export function getTasksByStatusQuery(status: TaskStatus) {
    return query(
        collection(db, COL.studioTasks),
        where("status", "==", status),
        orderBy("createdAt", "desc")
    );
}

export function getPendingReviewsQuery() {
    return query(
        collection(db, COL.studioReviews),
        where("status", "==", "pending"),
        orderBy("createdAt", "desc")
    );
}

export function getAssetsByProjectQuery(projectId: string) {
    return query(
        collection(db, COL.studioAssets),
        where("projectId", "==", projectId),
        orderBy("createdAt", "desc")
    );
}

// --- Status Helpers ---

export function getStatusColor(status: TaskStatus | ProjectStatus): string {
    const colors: Record<string, string> = {
        idea: "#94a3b8",
        planning: "#94a3b8",
        in_progress: "#3b82f6",
        active: "#3b82f6",
        review: "#f59e0b",
        completed: "#10b981",
        archived: "#64748b",
    };
    return colors[status] || "#94a3b8";
}

export function getStatusLabel(status: TaskStatus | ProjectStatus): string {
    const labels: Record<string, string> = {
        idea: "ไอเดีย",
        planning: "วางแผน",
        in_progress: "กำลังทำ",
        active: "กำลังดำเนินการ",
        review: "รอตรวจ",
        completed: "เสร็จสิ้น",
        archived: "เก็บถาวร",
    };
    return labels[status] || status;
}

export function getPriorityColor(priority: Priority): string {
    const colors: Record<Priority, string> = {
        low: "#94a3b8",
        medium: "#3b82f6",
        high: "#f59e0b",
        urgent: "#ef4444",
    };
    return colors[priority];
}

export function getPriorityLabel(priority: Priority): string {
    const labels: Record<Priority, string> = {
        low: "ต่ำ",
        medium: "ปานกลาง",
        high: "สูง",
        urgent: "เร่งด่วน",
    };
    return labels[priority];
}
