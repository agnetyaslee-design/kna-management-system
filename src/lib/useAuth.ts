"use client";

import { onAuthStateChanged, type User } from "firebase/auth";
import { useEffect, useState } from "react";
import { auth } from "@/lib/firebase";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { COL } from "@/lib/collections";

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      if (u) {
        // สร้าง/อัปเดต user profile ใน Firestore
        try {
          const userRef = doc(db, COL.users, u.uid);
          const userSnap = await getDoc(userRef);
          
          // Auto-set team สำหรับ email เฉพาะ
          const OPERATIONS_EMAIL = "eliyas.kna@gmail.com";
          const isOperations = u.email?.toLowerCase() === OPERATIONS_EMAIL.toLowerCase();
          
          if (!userSnap.exists()) {
            // สร้าง user profile ใหม่
            await setDoc(userRef, {
              uid: u.uid,
              displayName: u.displayName || null,
              email: u.email || null,
              photoURL: u.photoURL || null,
              team: isOperations ? "operations" : undefined,
              name: u.displayName || null,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
              isActive: true,
            });
          } else {
            const existingData = userSnap.data();
            // อัปเดตข้อมูลจาก Auth ถ้ามีการเปลี่ยนแปลง
            // ถ้าเป็น Operations email และยังไม่มี team ให้ตั้งค่าให้
            const updateData: any = {
              displayName: u.displayName || null,
              email: u.email || null,
              photoURL: u.photoURL || null,
              updatedAt: serverTimestamp(),
            };
            
            // Auto-set team สำหรับ Operations email ถ้ายังไม่มี team
            if (isOperations && !existingData.team) {
              updateData.team = "operations";
              updateData.name = u.displayName || existingData.name || null;
            }
            
            await setDoc(userRef, updateData, { merge: true });
          }
        } catch (error) {
          console.error("Error syncing user profile:", error);
        }
      }
      
      setUser(u);
      setLoading(false);
    });
    return () => unsub();
  }, []);

  return { user, loading };
}


