// src/lib/designService.ts
import { 
    collection, 
    addDoc, 
    updateDoc,
    deleteDoc,
    doc,
    serverTimestamp, 
    type Timestamp 
  } from "firebase/firestore";
  import { db } from "@/lib/firebase";
  import { COL } from "@/lib/collections";
  
  export type DesignStatus = "Todo" | "InProgress" | "Review" | "Done";
  export type Priority = "Low" | "Medium" | "High" | "Urgent";
  
  export type DesignJob = {
    id: string;
    title: string;
    description: string;
    requester: string; // ชื่อคนสั่งงาน
    assignedTo?: string; // ชื่อกราฟิกที่รับผิดชอบ
    status: DesignStatus;
    priority: Priority;
    refLink?: string; // ลิงก์แนบ (Canva/Drive)
    dueDate: string; // YYYY-MM-DD
    createdAt?: Timestamp;
  };
  
  // สร้างงานใหม่
  export async function createDesignJob(job: Omit<DesignJob, "id" | "createdAt">) {
    return await addDoc(collection(db, COL.designJobs), {
      ...job,
      createdAt: serverTimestamp(),
    });
  }
  
  // อัปเดตสถานะงาน (เช่น เลื่อนไปช่อง "กำลังทำ")
  export async function updateJobStatus(id: string, status: DesignStatus) {
    const ref = doc(db, COL.designJobs, id);
    await updateDoc(ref, { status });
  }
  
  // ลบงาน
  export async function deleteJob(id: string) {
    const ref = doc(db, COL.designJobs, id);
    await deleteDoc(ref);
  }