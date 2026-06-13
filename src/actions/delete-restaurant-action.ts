
'use server';
/**
 * @fileOverview A server-side utility for deleting restaurant accounts and ALL associated data.
 * This is a highly destructive operation that performs a recursive delete. It is now secured
 * with a server-side authorization check to ensure only superadmins can execute it.
 */

import { z } from 'zod';
import { adminAuth, adminFirestore } from '@/lib/firebase/admin/config';
import { verifySuperAdmin } from '@/lib/firebase/admin/auth';

const DeleteRestaurantInputSchema = z.object({
  restaurantId: z.string().min(1, "Restaurant ID is required."),
});
export type DeleteRestaurantInput = z.infer<typeof DeleteRestaurantInputSchema>;

const DeleteRestaurantOutputSchema = z.object({
  success: z.boolean(),
  message: z.string(),
});
export type DeleteRestaurantOutput = z.infer<typeof DeleteRestaurantOutputSchema>;

export async function deleteRestaurant(input: DeleteRestaurantInput): Promise<DeleteRestaurantOutput> {
  // 1. Authorization: Ensure the caller is a superadmin FIRST.
  await verifySuperAdmin();
  
  // 2. Validation
  const validationResult = DeleteRestaurantInputSchema.safeParse(input);
  if (!validationResult.success) {
      const firstError = validationResult.error.errors[0].message;
      throw new Error(firstError);
  }
  const { restaurantId } = validationResult.data;

  const db = adminFirestore;
  const batchSize = 100;

  // Helper function to delete a collection in batches
  async function deleteCollectionAtPath(collectionPath: string) {
      const collectionRef = db.collection(collectionPath);
      const query = collectionRef.limit(batchSize);

      let snapshot = await query.get();
      while (snapshot.size > 0) {
          const batch = db.batch();
          snapshot.docs.forEach(doc => {
              batch.delete(doc.ref);
          });
          await batch.commit();
          snapshot = await query.get();
      }
  }

  try {
      // 3. Execution
      // Delete known subcollections
      const subcollectionsToDelete = ['menu', 'menuTokens', 'config'];
      for (const subcollection of subcollectionsToDelete) {
          await deleteCollectionAtPath(`restaurants/${restaurantId}/${subcollection}`);
      }
      
      // Delete all orders for the restaurant
      const ordersQuery = db.collection('orders').where('restaurantId', '==', restaurantId).limit(batchSize);
      let ordersSnapshot = await ordersQuery.get();
      while(!ordersSnapshot.empty) {
          const batch = db.batch();
          ordersSnapshot.docs.forEach(doc => batch.delete(doc.ref));
          await batch.commit();
          ordersSnapshot = await ordersQuery.get();
      }

      // Delete complex nested chat data
      const tablesChatRef = db.collection(`chats/${restaurantId}/tables`);
      const tablesSnapshot = await tablesChatRef.get();
      if (!tablesSnapshot.empty) {
          for (const tableDoc of tablesSnapshot.docs) {
              await deleteCollectionAtPath(`chats/${restaurantId}/tables/${tableDoc.id}/messages`);
              await tableDoc.ref.delete();
          }
      }
      await db.doc(`chats/${restaurantId}`).delete().catch(() => {});

      // Delete the main restaurant document
      await db.collection("restaurants").doc(restaurantId).delete();
      
      // Delete Firebase Authentication user (do this last)
      await adminAuth.deleteUser(restaurantId);

      return {
          success: true,
          message: `Successfully deleted restaurant account and all associated data for ID ${restaurantId}.`,
      };
  } catch (e: unknown) {
    const error = e as { code?: string; message: string };
    if (process.env.NODE_ENV === "development") {
      console.error(`[DeleteRestaurantAction] CRITICAL ERROR deleting restaurant ${restaurantId}:`, error);
    }
    // Re-throw a generic error for production to prevent leaking implementation details.
    throw new Error("An unexpected error occurred during deletion. Please check server logs for details.");
  }
}
