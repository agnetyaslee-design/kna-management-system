"use client";

import { useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { COL } from "@/lib/collections";
import { useAuth } from "@/lib/useAuth";
import type { TeamType } from "@/lib/teamService";
import type { Permission } from "@/lib/permissions";
import { hasPermission, hasAllPermissions, hasAnyPermission } from "@/lib/permissions";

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
            role: data.role || data.name,
            name: data.name || data.displayName,
            email: data.email || user.email,
            isActive: data.isActive !== false,
          });
        } else {
          // ถ้ายังไม่มีข้อมูลใน Firestore ให้ใช้ข้อมูลจาก Auth
          setUserProfile({
            id: user.uid,
            team: undefined,
            role: "staff",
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
          role: "staff",
          name: user.displayName || undefined,
          email: user.email || undefined,
          isActive: true,
        });
        setLoading(false);
      }
    );

    return () => unsub();
  }, [user]);

  const checkPermission = (permission: Permission): boolean => {
    return hasPermission(userProfile?.team, permission);
  };

  const checkAllPermissions = (permissions: Permission[]): boolean => {
    return hasAllPermissions(userProfile?.team, permissions);
  };

  const checkAnyPermission = (permissions: Permission[]): boolean => {
    return hasAnyPermission(userProfile?.team, permissions);
  };

  return {
    user: userProfile,
    team: userProfile?.team,
    loading: authLoading || loading,
    hasPermission: checkPermission,
    hasAllPermissions: checkAllPermissions,
    hasAnyPermission: checkAnyPermission,
  };
}


