"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from "react";
import { onAuthStateChanged, getIdTokenResult, signInAnonymously, type User } from "firebase/auth";
import { auth } from "@/lib/firebase/config";
import type { FirebaseUser } from "@/types";
import { getRestaurantById } from "@/lib/firebase/firestore";
import { logout as firebaseLogout } from "@/lib/firebase/auth";
import { useToast } from "@/components/ui/use-toast";
import { useRouter, usePathname } from "next/navigation";

interface AuthContextType {
  user: FirebaseUser | null;
  loading: boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  recheckUserStatus: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};

function setCookie(name: string, value: string, days: number) {
  if (typeof window === 'undefined') return;
  let expires = "";
  if (days) {
    const date = new Date();
    date.setTime(date.getTime() + (days * 24 * 60 * 60 * 1000));
    expires = "; expires=" + date.toUTCString();
  }
  document.cookie = name + "=" + (value || "") + expires + "; path=/";
}

function eraseCookie(name: string) {
  if (typeof window === 'undefined') return;
  document.cookie = name + '=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT;';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const { toast } = useToast();
  const router = useRouter();
  const pathname = usePathname();

  const handleUserVerification = useCallback(async (firebaseUser: User | null) => {
    let mappedUser: FirebaseUser | null = null;

    if (!firebaseUser) {
      try {
        await signInAnonymously(auth);
        return;
      } catch (e) {
        console.error("[Auth] Anonymous sign-in failed:", e);
      }
      setUser(null);
      setIsAdmin(false);
      setIsSuperAdmin(false);
      setLoading(false);
      eraseCookie('firebaseIdToken');
      return;
    }

    mappedUser = {
      uid: firebaseUser.uid,
      email: firebaseUser.email,
      displayName: firebaseUser.displayName,
      isAnonymous: firebaseUser.isAnonymous,
      role: '',
      restaurantId: '',
    };

    try {
      const idTokenResult = await getIdTokenResult(firebaseUser, true);
      const claims = idTokenResult.claims;
      mappedUser.role = (claims.role as string) || '';
      mappedUser.restaurantId = (claims.restaurantId as string) || '';
      
      setCookie('firebaseIdToken', idTokenResult.token, 1);

      if (mappedUser.role === 'superadmin') {
        setUser(mappedUser);
        setIsAdmin(true);
        setIsSuperAdmin(true);
      } else if (mappedUser.role === 'restaurant_admin' && mappedUser.restaurantId) {
        const restaurant = await getRestaurantById(mappedUser.restaurantId);
        if (restaurant?.isActive) {
          setUser(mappedUser);
          setIsAdmin(true);
          setIsSuperAdmin(false);
        } else {
          throw new Error("Account is currently inactive.");
        }
      } else {
         setUser(mappedUser);
         setIsAdmin(false);
         setIsSuperAdmin(false);
      }
    } catch (error: any) {
      eraseCookie('firebaseIdToken');
      if (pathname.startsWith('/admin/') && !pathname.startsWith('/admin/login')) {
         toast({ variant: "destructive", title: "Access Denied", description: error.message });
         await firebaseLogout();
         router.replace('/admin/login');
      }
      setUser(mappedUser);
      setIsAdmin(false);
      setIsSuperAdmin(false);
    } finally {
      setLoading(false);
    }
  }, [toast, router, pathname]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      handleUserVerification(firebaseUser);
    });
    return () => unsubscribe();
  }, [handleUserVerification]);

  const recheckUserStatus = async () => {
    setLoading(true);
    await handleUserVerification(auth.currentUser);
  };

  return (
    <AuthContext.Provider value={{ user, loading, isAdmin, isSuperAdmin, recheckUserStatus }}>
      {children}
    </AuthContext.Provider>
  );
}
