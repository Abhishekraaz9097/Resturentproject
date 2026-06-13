import {
  collection,
  addDoc,
  getDocs,
  getDoc,
  doc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  Timestamp,
  serverTimestamp,
  onSnapshot,
  setDoc,
  Unsubscribe,
} from "firebase/firestore";
import { db } from "./config";
import type {
  MenuItem,
  Order,
  Category,
  OrderStatus,
  ChatMessage,
  PaymentSettings,
  PaymentStatus,
  BrandingSettings,
  Restaurant,
} from "@/types";
import { startOfDay, endOfDay } from 'date-fns';
import { clearChatForTableAction } from "@/actions/clear-chat-action";

const RESTAURANTS_COLLECTION = "restaurants";
const MENU_ITEMS_SUBCOLLECTION = "menu"; 
const ORDERS_COLLECTION = "orders";
const CONFIG_SUBCOLLECTION = "config";
const PAYMENT_SETTINGS_DOC_ID = "paymentSettings";
const BRANDING_SETTINGS_DOC_ID = "brandingSettings";
const CHATS_COLLECTION = "chats";

/**
 * Sanitizes data for Firestore, replacing undefined with null and ensuring FieldValues are preserved.
 */
const sanitizeData = (data: any): any => {
  if (data === undefined) return null;
  if (data === null || typeof data !== 'object') return data;
  if (data instanceof Timestamp) return data;
  if (data?._methodName || (data?.constructor && data.constructor.name === 'FieldValue')) return data;

  if (Array.isArray(data)) {
    return data.map(item => sanitizeData(item));
  }

  const sanitized: any = {};
  for (const key in data) {
    if (Object.prototype.hasOwnProperty.call(data, key)) {
      const value = data[key];
      if (value !== undefined) {
        sanitized[key] = sanitizeData(value);
      }
    }
  }
  return sanitized;
};

export const getAllRestaurants = async (): Promise<Restaurant[]> => {
  try {
    const restaurantsRef = collection(db, RESTAURANTS_COLLECTION);
    const q = query(restaurantsRef, orderBy("createdAt", "desc"));
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(
      (docSnap) => ({ id: docSnap.id, ...docSnap.data() } as Restaurant)
    );
  } catch (error: unknown) {
    throw error;
  }
};

export const getRestaurantById = async (restaurantId: string): Promise<Restaurant | null> => {
  if (!restaurantId) return null;
  try {
    const restaurantRef = doc(db, RESTAURANTS_COLLECTION, restaurantId);
    const docSnap = await getDoc(restaurantRef);
    return docSnap.exists() ? ({ id: docSnap.id, ...docSnap.data() } as Restaurant) : null;
  } catch (error: unknown) {
    throw error;
  }
};

export const addMenuItem = async (
  restaurantId: string,
  itemData: Omit<MenuItem, "id" | "restaurantId" | "createdAt" | "updatedAt" | "averageRating" | "ratingCount">
): Promise<string> => {
  if (!restaurantId) throw new Error("restaurantId is required.");
  try {
    const menuItemsRef = collection(db, RESTAURANTS_COLLECTION, restaurantId, MENU_ITEMS_SUBCOLLECTION);
    const sanitized = sanitizeData({
      ...itemData,
      restaurantId: restaurantId, 
      averageRating: 0,
      ratingCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const docRef = await addDoc(menuItemsRef, sanitized);
    return docRef.id;
  } catch (error: unknown) {
    throw error;
  }
};

export const getMenuItems = async (
  restaurantId: string,
  category?: Category
): Promise<MenuItem[]> => {
  if (!restaurantId) return [];
  try {
    const menuItemsRef = collection(db, RESTAURANTS_COLLECTION, restaurantId, MENU_ITEMS_SUBCOLLECTION);
    const constraints: any[] = [orderBy("category"), orderBy("name")];
    if (category) constraints.push(where("category", "==", category));
    
    const q = query(menuItemsRef, ...constraints);
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as MenuItem));
  } catch (error: unknown) {
    throw error;
  }
};

export const updateMenuItem = async (
  restaurantId: string,
  id: string,
  updates: Partial<MenuItem>
): Promise<void> => {
  try {
    const docRef = doc(db, RESTAURANTS_COLLECTION, restaurantId, MENU_ITEMS_SUBCOLLECTION, id);
    const sanitized = sanitizeData({ ...updates, updatedAt: serverTimestamp() });
    await updateDoc(docRef, sanitized);
  } catch (error: unknown) {
    throw error;
  }
};

export const deleteMenuItem = async (restaurantId: string, id: string): Promise<void> => {
  try {
    await deleteDoc(doc(db, RESTAURANTS_COLLECTION, restaurantId, MENU_ITEMS_SUBCOLLECTION, id));
  } catch (error: unknown) {
    throw error;
  }
};

export const placeOrder = async (
  orderData: Omit<Order, "id" | "timestamp" | "updatedAt">
): Promise<string> => {
  try {
    const rawData = {
      ...orderData,
      timestamp: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const sanitizedData = sanitizeData(rawData);
    const orderDocRef = await addDoc(collection(db, ORDERS_COLLECTION), sanitizedData);
    return orderDocRef.id;
  } catch (error: any) {
    throw error;
  }
};

export const getOrders = async (
  restaurantId?: string, 
  status?: OrderStatus | "all", 
  forDate?: Date
): Promise<Order[]> => {
  try {
    const ordersRef = collection(db, ORDERS_COLLECTION);
    const constraints: any[] = [];

    // Critical fix: ensuring restaurantId is valid and not an empty string
    if (restaurantId && restaurantId.trim() !== "") {
      constraints.push(where("restaurantId", "==", restaurantId));
    }
    
    const filterStatus = status as string;
    if (filterStatus && filterStatus !== "all") {
      constraints.push(where("status", "==", filterStatus));
    }

    if (forDate) {
      constraints.push(where("timestamp", ">=", Timestamp.fromDate(startOfDay(forDate))));
      constraints.push(where("timestamp", "<=", Timestamp.fromDate(endOfDay(forDate))));
    }

    constraints.push(orderBy("timestamp", "desc"));
    const q = query(ordersRef, ...constraints);
    const snapshot = await getDocs(q);
    return snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() } as Order));
  } catch (error: unknown) {
    throw error;
  }
};

export const onOrdersUpdate = (
  callback: (orders: Order[]) => void,
  restaurantId?: string,
  filterStatus?: OrderStatus[],
  forDate?: Date,
  onError?: (error: Error) => void
): Unsubscribe => {
  const ordersRef = collection(db, ORDERS_COLLECTION);
  const constraints: any[] = [];

  if (restaurantId && restaurantId.trim() !== "") {
    constraints.push(where("restaurantId", "==", restaurantId));
  }
  
  if (filterStatus && filterStatus.length > 0) {
    constraints.push(where("status", "in", filterStatus));
  }
  
  if (forDate) {
    constraints.push(where("timestamp", ">=", Timestamp.fromDate(startOfDay(forDate))));
    constraints.push(where("timestamp", "<=", Timestamp.fromDate(endOfDay(forDate))));
  }

  constraints.push(orderBy("timestamp", "desc"));
  const q = query(ordersRef, ...constraints);

  return onSnapshot(q, (snapshot) => {
    const orders = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Order));
    callback(orders);
  }, (err) => { 
    if (onError) onError(err);
  });
};

export const updateOrderStatus = async (
  id: string,
  status: OrderStatus,
  estimatedReadyAt?: Timestamp
): Promise<void> => {
  try {
    const docRef = doc(db, ORDERS_COLLECTION, id);
    const updateData: any = { status, updatedAt: serverTimestamp() };
    if (estimatedReadyAt) updateData.estimatedReadyAt = estimatedReadyAt;
    await updateDoc(docRef, updateData);
  } catch (error: unknown) {
    throw error;
  }
};

export const updateOrderPaymentStatus = async (
  orderId: string,
  paymentStatus: PaymentStatus
): Promise<void> => {
  try {
    const orderRef = doc(db, ORDERS_COLLECTION, orderId);
    await updateDoc(orderRef, { paymentStatus, updatedAt: serverTimestamp() });
  } catch (error: unknown) {
    throw error;
  }
};

export const getPaymentSettings = async (restaurantId: string): Promise<PaymentSettings | null> => {
  if (!restaurantId) return null;
  try {
    const docRef = doc(db, RESTAURANTS_COLLECTION, restaurantId, CONFIG_SUBCOLLECTION, PAYMENT_SETTINGS_DOC_ID);
    const docSnap = await getDoc(docRef);
    return docSnap.exists() ? (docSnap.data() as PaymentSettings) : null;
  } catch (error: unknown) {
    return null; 
  }
};

export const setPaymentSettings = async (restaurantId: string, settings: Partial<PaymentSettings>): Promise<void> => {
  try {
    const docRef = doc(db, RESTAURANTS_COLLECTION, restaurantId, CONFIG_SUBCOLLECTION, PAYMENT_SETTINGS_DOC_ID);
    const sanitized = sanitizeData({ ...settings, updatedAt: serverTimestamp() });
    await setDoc(docRef, sanitized, { merge: true });
  } catch (error: unknown) {
    throw error;
  }
};

export const getBrandingSettings = async (restaurantId: string): Promise<BrandingSettings | null> => {
  if (!restaurantId) return null;
  try {
    const docRef = doc(db, RESTAURANTS_COLLECTION, restaurantId, CONFIG_SUBCOLLECTION, BRANDING_SETTINGS_DOC_ID);
    const docSnap = await getDoc(docRef);
    return docSnap.exists() ? (docSnap.data() as BrandingSettings) : null;
  } catch (error: unknown) {
    return null;
  }
};

export const setBrandingSettings = async (restaurantId: string, settings: Partial<BrandingSettings>): Promise<void> => {
  try {
    const docRef = doc(db, RESTAURANTS_COLLECTION, restaurantId, CONFIG_SUBCOLLECTION, BRANDING_SETTINGS_DOC_ID);
    const sanitized = sanitizeData({ ...settings, updatedAt: serverTimestamp() });
    await setDoc(docRef, sanitized, { merge: true });
  } catch (error: unknown) {
    throw error;
  }
};

export const sendChatMessage = async (
  restaurantId: string,
  tableNumber: string,
  messageText: string,
  senderType: ChatMessage["senderType"],
  senderName?: string,
  uid?: string
): Promise<string> => {
  const messageData = sanitizeData({
    tableNumber, 
    text: messageText,
    senderType,
    senderName: senderName || (senderType === "customer" ? `Table ${tableNumber}` : "Staff"),
    timestamp: serverTimestamp(),
    uid: uid,
  });
  try {
    const messagesRef = collection(db, CHATS_COLLECTION, restaurantId, "tables", tableNumber, "messages");
    const docRef = await addDoc(messagesRef, messageData);
    return docRef.id;
  } catch (error: unknown) {
    throw error;
  }
};

export const onChatMessagesUpdate = (
  restaurantId: string,
  tableNumber: string,
  callback: (messages: ChatMessage[]) => void,
  onError?: (error: Error) => void
): Unsubscribe => {
  if (!restaurantId || !tableNumber) return () => {};
  const messagesRef = collection(db, CHATS_COLLECTION, restaurantId, "tables", tableNumber, "messages");
  const q = query(messagesRef, orderBy("timestamp", "asc"));

  return onSnapshot(q, (snapshot) => {
    const messages = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ChatMessage));
    callback(messages);
  }, (err) => {
    if (onError) onError(err);
  });
};

export const clearChatForTable = async (restaurantId: string, tableNumber: string): Promise<void> => {
  try {
    const result = await clearChatForTableAction({ restaurantId, tableNumber });
    if (!result.success) throw new Error(result.message);
  } catch (error: unknown) {
    throw error;
  }
};
