"use client";

import type { ReactNode } from "react";
import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import type { MenuItem as MenuItemType, CartItem, CustomerInfo, Order, PaymentMethod, Variant, AddOn } from "@/types";
import { placeOrder as placeOrderInFirestore } from "@/lib/firebase/firestore";
import { Timestamp } from "firebase/firestore";
import { addMinutes } from "date-fns";
import { useAuth } from "@/contexts/auth-context";

interface CartContextType {
  cart: CartItem[];
  addToCart: (item: MenuItemType, selectedVariant?: Variant, selectedAddOns?: AddOn[]) => void;
  removeFromCart: (cartItemId: string) => void;
  updateQuantity: (cartItemId: string, quantity: number) => void;
  clearCart: () => void;
  getTotalAmount: () => number;
  getItemCount: () => number;
  placeOrderContext: (
    customerInfo: CustomerInfo,
    tableNumbers: string[],
    restaurantId: string,
    specialInstructions?: string,
    paymentMethod?: PaymentMethod,
    sessionId?: string
  ) => Promise<{success: boolean, orderId?: string, error?: unknown}>;
  lastPlacedOrderId: string | null;
  setLastPlacedOrderId: (orderId: string | null) => void;
  placedOrderIdsFromSession: string[];
  addOrderToSessionHistory: (orderId: string) => void;
}

export const CartContext = createContext<CartContextType | undefined>(undefined);

const CART_LOCAL_KEY = "tableServeCart";
const LAST_ORDER_ID_LOCAL_KEY = "tableServeLastPlacedOrderId";
const SESSION_ORDER_HISTORY_LOCAL_KEY = "tableServeSessionOrderHistory";

export function CartProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  
  const [cart, setCart] = useState<CartItem[]>([]);
  const [lastPlacedOrderId, setLastPlacedOrderIdState] = useState<string | null>(null);
  const [placedOrderIdsFromSession, setPlacedOrderIdsFromSession] = useState<string[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    try {
      const storedCart = localStorage.getItem(CART_LOCAL_KEY);
      if (storedCart) setCart(JSON.parse(storedCart));

      const storedLastOrderId = localStorage.getItem(LAST_ORDER_ID_LOCAL_KEY);
      if (storedLastOrderId) setLastPlacedOrderIdState(storedLastOrderId);

      const storedOrderHistory = localStorage.getItem(SESSION_ORDER_HISTORY_LOCAL_KEY);
      if(storedOrderHistory) setPlacedOrderIdsFromSession(JSON.parse(storedOrderHistory));
    } catch (e) {
      console.error("[CartContext] Hydration error:", e);
    }
    setIsHydrated(true);
  }, []);

  useEffect(() => {
    if (isHydrated) {
      localStorage.setItem(CART_LOCAL_KEY, JSON.stringify(cart));
    }
  }, [cart, isHydrated]);

  const setLastPlacedOrderId = useCallback((orderId: string | null) => {
    setLastPlacedOrderIdState(orderId);
    if (isHydrated) {
      if (orderId) localStorage.setItem(LAST_ORDER_ID_LOCAL_KEY, orderId);
      else localStorage.removeItem(LAST_ORDER_ID_LOCAL_KEY);
    }
  }, [isHydrated]);

  const addOrderToSessionHistory = useCallback((orderId: string) => {
    setPlacedOrderIdsFromSession(prevIds => {
      const newIds = Array.from(new Set([...prevIds, orderId]));
      if (isHydrated) localStorage.setItem(SESSION_ORDER_HISTORY_LOCAL_KEY, JSON.stringify(newIds));
      return newIds;
    });
  }, [isHydrated]);

  const addToCart = useCallback((item: MenuItemType, selectedVariant?: Variant, selectedAddOns: AddOn[] = []) => {
    const basePrice = selectedVariant ? Number(selectedVariant.price || 0) : Number(item.price || 0);
    const addOnsPrice = selectedAddOns.reduce((sum, addon) => sum + Number(addon.price || 0), 0);
    const effectivePrice = basePrice + addOnsPrice;
    const sortedAddOnIds = selectedAddOns.map(a => a.id).sort().join('_');
    const cartItemId = `${item.id}${selectedVariant ? `_v_${selectedVariant.id}` : ''}${selectedAddOns.length > 0 ? `_a_${sortedAddOnIds}` : ''}`;

    setCart((prev) => {
      const existing = prev.find((ci) => ci.id === cartItemId);
      if (existing) return prev.map((ci) => ci.id === cartItemId ? { ...ci, quantity: ci.quantity + 1 } : ci);
      return [...prev, {
        id: cartItemId, 
        menuItemId: item.id, 
        name: item.name, 
        quantity: 1, 
        category: item.category,
        basePrice: Number(item.price || 0), 
        selectedAddOns, 
        effectivePrice, 
        // Fix: Use nullish coalescing to satisfy string | null type
        imageUrl: item.imageUrl ?? null,
        isVegetarian: item.isVegetarian ?? true, 
        selectedVariant: selectedVariant || null, 
        prepTimeMinutes: item.prepTimeMinutes || 10
      }];
    });
  }, []);

  const removeFromCart = useCallback((id: string) => setCart((prev) => prev.filter((i) => i.id !== id)), []);
  const updateQuantity = useCallback((id: string, q: number) => {
    if (q <= 0) removeFromCart(id);
    else setCart((prev) => prev.map((i) => i.id === id ? { ...i, quantity: q } : i));
  }, [removeFromCart]);

  const clearCart = useCallback(() => {
    setCart([]);
    if (typeof window !== 'undefined') localStorage.removeItem(CART_LOCAL_KEY);
  }, []);

  const getTotalAmount = useCallback(() => cart.reduce((t, i) => t + i.effectivePrice * i.quantity, 0), [cart]);
  const getItemCount = useCallback(() => cart.reduce((c, i) => c + i.quantity, 0), [cart]);

  const placeOrderContext = useCallback(async (
    info: CustomerInfo, 
    tables: string[], 
    rId: string, 
    instructions?: string, 
    method?: PaymentMethod, 
    sId?: string
  ) => {
    if (!rId || cart.length === 0 || !user?.uid || !sId) {
      return { success: false, error: "Order validation failed. Please check your connection." };
    }
    
    try {
      const totalPrep = cart.reduce((t, i) => t + ((i.prepTimeMinutes || 0) * i.quantity), 0);
      
      const orderData: Omit<Order, "id" | "timestamp" | "updatedAt"> = {
        restaurantId: rId,
        customerUid: user.uid,
        customerName: info.name || "Customer",
        phoneNumber: info.phoneNumber || "N/A",
        tableNumbers: tables,
        items: cart,
        totalAmount: getTotalAmount(),
        status: "pending",
        specialInstructions: instructions || "",
        paymentMethod: method || "CashOnDelivery",
        paymentStatus: "pending",
        estimatedReadyAt: Timestamp.fromDate(addMinutes(new Date(), totalPrep || 15)),
        sessionId: sId,
      };

      const orderId = await placeOrderInFirestore(orderData);
      
      addOrderToSessionHistory(orderId);
      setLastPlacedOrderId(orderId);
      clearCart();
      
      return { success: true, orderId };
    } catch (e: any) {
      console.error("[CartContext] placeOrderContext error:", e);
      return { success: false, error: e.message || "Database error. Please try again." };
    }
  }, [cart, user, getTotalAmount, addOrderToSessionHistory, setLastPlacedOrderId, clearCart]);

  if (!isHydrated) return null;

  return (
    <CartContext.Provider value={{
      cart, addToCart, removeFromCart, updateQuantity, clearCart, getTotalAmount, getItemCount,
      placeOrderContext, lastPlacedOrderId, setLastPlacedOrderId, placedOrderIdsFromSession,
      addOrderToSessionHistory
    }}>
      {children}
    </CartContext.Provider>
  );
}

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used within a CartProvider");
  return context;
};
