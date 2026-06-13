
"use client";

import type { ReactNode } from "react";
import React from "react";
import { AuthProvider } from "@/contexts/auth-context";
import { CartProvider } from '@/contexts/cart-context';

/**
 * Root Client Providers wrapper.
 * This component handles the wrapping of all client-side contexts.
 */
export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <CartProvider>
        {children}
      </CartProvider>
    </AuthProvider>
  );
}

export { useAuth } from "@/contexts/auth-context";
