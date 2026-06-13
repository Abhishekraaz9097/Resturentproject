import 'server-only';
/**
 * @fileOverview Server-side only database fetching utilities for menu data.
 * Enhanced with robust serialization to handle Firestore Timestamps in Next.js 16.
 */

import { adminFirestore } from './config';
import type { Restaurant, BrandingSettings, MenuItem, PaymentSettings } from '@/types';

const RESTAURANTS_COLLECTION = "restaurants";
const MENU_ITEMS_SUBCOLLECTION = "menu";
const CONFIG_SUBCOLLECTION = "config";
const BRANDING_SETTINGS_DOC_ID = "brandingSettings";
const PAYMENT_SETTINGS_DOC_ID = "paymentSettings";

interface RestaurantMenuData {
    restaurantDetails: Restaurant | null;
    brandingSettings: BrandingSettings | null;
    paymentSettings: PaymentSettings | null;
    menuItems: MenuItem[];
}

/**
 * Robustly converts non-serializable objects (like Timestamps) into serializable strings.
 * Handles nested objects and arrays for deep data structures.
 */
const makeSerializable = (data: any): any => {
    if (data === null || data === undefined) return data;

    // Handle Firestore Timestamps (Admin SDK)
    if (typeof data.toDate === 'function') {
        return data.toDate().toISOString();
    }
    
    // Handle objects with _seconds (another common Admin SDK timestamp format)
    if (typeof data === 'object' && '_seconds' in data && '_nanoseconds' in data) {
        return new Date(data._seconds * 1000).toISOString();
    }

    // Handle Arrays
    if (Array.isArray(data)) {
        return data.map(makeSerializable);
    }

    // Handle Objects
    if (typeof data === 'object' && (data.constructor.name === 'Object' || !data.constructor)) {
        const obj: any = {};
        for (const key in data) {
            if (Object.prototype.hasOwnProperty.call(data, key)) {
                obj[key] = makeSerializable(data[key]);
            }
        }
        return obj;
    }

    return data;
};

export async function getRestaurantMenuDataForServer(restaurantId: string): Promise<RestaurantMenuData> {
    if (!restaurantId) {
        throw new Error("Restaurant ID is required.");
    }
    
    try {
        const restaurantDocRef = adminFirestore.collection(RESTAURANTS_COLLECTION).doc(restaurantId);
        
        const restaurantDocSnap = await restaurantDocRef.get();
        if (!restaurantDocSnap.exists) {
            throw new Error(`Restaurant with ID ${restaurantId} not found.`);
        }
        const restaurantDetails = { id: restaurantDocSnap.id, ...restaurantDocSnap.data() } as Restaurant;

        const menuItemsCollectionRef = restaurantDocRef.collection(MENU_ITEMS_SUBCOLLECTION);
        const menuQuery = menuItemsCollectionRef.orderBy("category").orderBy("name");
        const menuQuerySnapshot = await menuQuery.get();
        
        const menuItems = menuQuerySnapshot.docs.map(docSnap => ({
            id: docSnap.id,
            ...docSnap.data()
        } as MenuItem)).filter(item => !item.isOutOfStock);

        let brandingSettings: BrandingSettings | null = null;
        try {
            const brandingSnap = await restaurantDocRef.collection(CONFIG_SUBCOLLECTION).doc(BRANDING_SETTINGS_DOC_ID).get();
            if (brandingSnap.exists) brandingSettings = brandingSnap.data() as BrandingSettings;
        } catch (e) {}

        let paymentSettings: PaymentSettings | null = null;
        try {
            const paymentSnap = await restaurantDocRef.collection(CONFIG_SUBCOLLECTION).doc(PAYMENT_SETTINGS_DOC_ID).get();
            if (paymentSnap.exists) paymentSettings = paymentSnap.data() as PaymentSettings;
        } catch (e) {}

        // Critical: Ensure full serialization of all returned objects
        return {
            restaurantDetails: makeSerializable(restaurantDetails),
            brandingSettings: makeSerializable(brandingSettings),
            paymentSettings: makeSerializable(paymentSettings),
            menuItems: makeSerializable(menuItems)
        };

    } catch (error: unknown) {
        if (process.env.NODE_ENV === "development") {
            console.error(`[AdminMenuData] Failed for R:${restaurantId}`, error);
        }
        throw error;
    }
}
