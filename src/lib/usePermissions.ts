"use client";

import { useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { COL } from "@/lib/collections";
import { useAuth } from "@/lib/useAuth";
import type { TeamType } from "@/lib/teamService";
import { can, normalizeRole, type Action, type Feature } from "@/lib/acl";
import { isSuperAdmin } from "@/lib/permissions";

export type UserProfile = {
  id: string;
  team?: TeamType;
  role?: string;
  name?: string;
  email?: string;
  isActive?: boolean;
};

export function usePermissions() {
  const { user, loading: authLoading } = useAuth();
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setUserProfile(null);
      setLoading(false);
      return;
    }

    const unsub = onSnapshot(
      doc(db, COL.users, user.uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setUserProfile({
            id: snap.id,
            team: data.team as TeamType,
            role: typeof data.role === "string" ? data.role : undefined,
            name: data.name || data.displayName,
            email: data.email || user.email,
            isActive: data.isActive !== false,
          });
        } else {
          // ถ้ายังไม่มีข้อมูลใน Firestore ให้ใช้ข้อมูลจาก Auth
          setUserProfile({
            id: user.uid,
            team: undefined,
            role: undefined,
            name: user.displayName || undefined,
            email: user.email || undefined,
            isActive: true,
          });
        }
        setLoading(false);
      },
      (error) => {
        console.error("Error fetching user profile:", error);
        // ถ้า error ให้ใช้ข้อมูลจาก Auth
        setUserProfile({
          id: user.uid,
          team: undefined,
          role: undefined,
          name: user.displayName || undefined,
          email: user.email || undefined,
          isActive: true,
        });
        setLoading(false);
      }
    );

    return () => unsub();
  }, [user]);

  const normalizedRole = normalizeRole(userProfile?.role);
  const role = normalizedRole ?? (isSuperAdmin(userProfile?.email || user?.email) ? "super_admin" : undefined);

  const checkAccess = (feature: Feature, action: Action): boolean => {
    return can(role, feature, action);
  };

  return {
    user: userProfile,
    team: userProfile?.team,
    role,
    loading: authLoading || loading,
    can: checkAccess,
  };
}


