import 'server-only';
/**
 * @fileOverview Centralized server-side authentication utilities.
 * This file contains the reusable function for verifying superadmin privileges
 * from a server context (like a Server Action).
 */

import { cookies } from 'next/headers';
import { adminAuth } from '@/lib/firebase/admin/config';

/**
 * Verifies if the currently logged-in user (based on the auth cookie) is a superadmin.
 * This function should be called at the beginning of any Server Action that requires
 * superadmin privileges. It reads the ID token from the 'firebaseIdToken' cookie,
* verifies it with the Firebase Admin SDK, and checks for the 'superadmin' custom claim.
 *
 * @throws {Error} Throws an error with a specific message if the user is not authenticated,
 * if the token is invalid/expired, or if the user lacks the 'superadmin' role.
 */
export async function verifySuperAdmin(): Promise<void> {
  const cookieStore = await cookies();
  const idToken = cookieStore.get('firebaseIdToken')?.value;

  if (!idToken) {
    throw new Error('UNAUTHENTICATED: Please log in again.');
  }

  try {
    const decodedToken = await adminAuth.verifyIdToken(idToken);
    if (decodedToken.role !== 'superadmin') {
      // This case means the token is valid, but the user lacks the 'superadmin' role.
      throw new Error(`PERMISSION_DENIED: User does not have the required "superadmin" role.`);
    }
    // If we reach here, the user is a verified superadmin.
  } catch (error: any) {
    if (process.env.NODE_ENV === 'development') {
        console.error("[verifySuperAdmin] Token verification failed. Error Code:", error.code, "Message:", error.message);
    }
    // For production, throw a generic error to prevent leaking implementation details about roles or token status.
    throw new Error(`PERMISSION_DENIED: You do not have permission to perform this action.`);
  }
}

/**
 * Verifies if the currently logged-in user is either a superadmin OR a restaurant admin
 * for the specified restaurant. This is useful for actions that can be performed by either.
 * @param restaurantId The ID of the restaurant to check ownership against.
 * @throws {Error} If the user is not authenticated or not authorized for the resource.
 */
export async function verifyAdminForRestaurant(restaurantId: string): Promise<void> {
    const cookieStore = await cookies();
    const idToken = cookieStore.get('firebaseIdToken')?.value;

    if (!idToken) {
        throw new Error('UNAUTHENTICATED: Please log in again.');
    }
    if (!restaurantId) {
        throw new Error('BAD_REQUEST: A restaurant ID must be provided for verification.');
    }

    try {
        const decodedToken = await adminAuth.verifyIdToken(idToken);
        const isSuper = decodedToken.role === 'superadmin';
        const isOwner = decodedToken.role === 'restaurant_admin' && decodedToken.restaurantId === restaurantId;

        if (!isSuper && !isOwner) {
            throw new Error(`PERMISSION_DENIED: User is not authorized to manage restaurant ID ${restaurantId}.`);
        }
        // If we reach here, user is authorized.
    } catch (error: any) {
        if (process.env.NODE_ENV === 'development') {
            console.error(`[verifyAdminForRestaurant] Token verification failed for R_ID ${restaurantId}. Error:`, error.message);
        }
        // Re-throw a generic error.
        throw new Error(`PERMISSION_DENIED: You do not have permission to perform this action.`);
    }
}