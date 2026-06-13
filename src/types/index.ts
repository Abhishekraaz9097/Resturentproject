import type { Timestamp } from "firebase/firestore";

export type Category = "Starters" | "Main Course" | "Desserts" | "Drinks" | "Sides";
export const categories: Category[] = ["Starters", "Main Course", "Desserts", "Drinks", "Sides"];

export interface AddOn {
  id: string;
  name: string;
  price: number;
}

export interface Variant {
  id: string;
  name: string;
  price: number; 
}

export interface MenuItem {
  id: string;
  restaurantId: string;
  name: string;
  price: number;
  description: string;
  imageUrl: string;
  category: Category;
  isVegetarian?: boolean;
  isOutOfStock?: boolean;
  availableAddOns?: AddOn[];
  variants?: Variant[];
  averageRating?: number;
  ratingCount?: number;
  isBestseller?: boolean;
  isNew?: boolean;
  tags?: string[];
  prepTimeMinutes?: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CartItem {
  id: string;
  menuItemId: string;
  name: string;
  quantity: number;
  // Use string | null to be consistent with Firestore data and prevent type errors
  imageUrl: string | null; 
  category: Category;
  isVegetarian?: boolean;
  prepTimeMinutes?: number;
  basePrice: number;
  selectedVariant: Variant | null;
  selectedAddOns: AddOn[];
  effectivePrice: number;
}

export interface CustomerInfo {
  name: string;
  phoneNumber: string;
}

export type OrderStatus = "pending" | "preparing" | "served" | "completed" | "cancelled";
export const orderStatuses: OrderStatus[] = ["pending", "preparing", "served", "completed", "cancelled"];

export type PaymentMethod = "UPI" | "Card" | "Barcode" | "CashOnDelivery";
export type PaymentStatus = "pending" | "completed" | "failed";

export interface Order {
  id: string;
  restaurantId: string;
  customerUid: string;
  customerName: string;
  phoneNumber: string;
  tableNumbers: string[];
  items: CartItem[];
  totalAmount: number;
  timestamp: Timestamp;
  status: OrderStatus;
  specialInstructions?: string;
  paymentMethod?: PaymentMethod;
  paymentStatus?: PaymentStatus;
  updatedAt?: Timestamp;
  estimatedReadyAt?: Timestamp;
  sessionId?: string;
}

export interface FirebaseUser {
  uid: string;
  email: string | null;
  displayName?: string | null;
  isAnonymous?: boolean;
  isAdmin?: boolean; 
  role?: "superadmin" | "restaurant_admin" | string; 
  restaurantId?: string; 
}

export type ChatMessageSender = "customer" | "staff";

export interface ChatMessage {
  id:string;
  tableNumber: string;
  text: string;
  senderType: ChatMessageSender;
  senderName?: string;
  timestamp: Timestamp;
  uid?: string;
}

export interface PaymentSettings {
  upiId?: string;
  paymentQRCodeUrl?: string;
  updatedAt?: Timestamp;
}

export interface BrandingSettings {
  restaurantLogoUrl?: string;
  themeBackground?: string;
  themeForeground?: string;
  themePrimary?: string;
  themePrimaryForeground?: string;
  themeAccent?: string;
  themeAccentForeground?: string;
  updatedAt?: Timestamp;
}

export type SubscriptionPlan = "free" | "trial" | "pro";
export const subscriptionPlans: SubscriptionPlan[] = ["free", "trial", "pro"];

export interface RestaurantSubscription {
  plan: SubscriptionPlan;
  startDate: Timestamp | null;
  endDate: Timestamp | null;
  isActive: boolean; 
  updatedAt?: Timestamp;
}

export interface Restaurant {
  id: string;
  name: string;
  ownerEmail: string;
  createdAt: Timestamp;
  isActive: boolean; 
  subscription?: RestaurantSubscription; 
  lastActive?: Timestamp;
  updatedAt?: Timestamp;
}

export interface MenuSession {
  id: string;
  restaurantId: string;
  tableNumber: string;
  createdAt: Timestamp;
  expiresAt: Timestamp;
  device_uid: string; 
  status: 'active' | 'expired' | 'closed';
}
