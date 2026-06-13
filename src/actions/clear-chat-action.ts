'use server';

import { z } from 'zod';
import { adminFirestore } from '@/lib/firebase/admin/config';
import { verifyAdminForRestaurant } from '@/lib/firebase/admin/auth';

const ClearChatInputSchema = z.object({
  restaurantId: z.string().min(1, "Restaurant ID is required."),
  tableNumber: z.string().min(1, "Table number is required."),
});
export type ClearChatInput = z.infer<typeof ClearChatInputSchema>;

const ClearChatOutputSchema = z.object({
  success: z.boolean(),
  message: z.string(),
  deletedCount: z.number(),
});
export type ClearChatOutput = z.infer<typeof ClearChatOutputSchema>;


export async function clearChatForTableAction(input: ClearChatInput): Promise<ClearChatOutput> {
  // 1. Authorization
  await verifyAdminForRestaurant(input.restaurantId);

  // 2. Validation
  const validationResult = ClearChatInputSchema.safeParse(input);
  if (!validationResult.success) {
      throw new Error(validationResult.error.errors[0].message);
  }
  const { restaurantId, tableNumber } = validationResult.data;

  // 3. Execution
  const messagesRef = adminFirestore.collection(`chats/${restaurantId}/tables/${tableNumber}/messages`);
  const batchSize = 100;

  try {
    let deletedCount = 0;
    let query = messagesRef.limit(batchSize);
    let snapshot = await query.get();

    while (snapshot.size > 0) {
        const batch = adminFirestore.batch();
        snapshot.docs.forEach(doc => {
            batch.delete(doc.ref);
        });
        await batch.commit();
        deletedCount += snapshot.size;
        snapshot = await query.get();
    }

    if (process.env.NODE_ENV === "development") {
        console.log(`[ClearChatAction] Successfully deleted ${deletedCount} messages for R_ID:${restaurantId}, Table:${tableNumber}.`);
    }
    
    return {
        success: true,
        message: `Successfully cleared chat for table ${tableNumber}.`,
        deletedCount: deletedCount,
    };
  } catch (error: unknown) {
      const err = error as Error;
      if (process.env.NODE_ENV === "development") {
        console.error(`[ClearChatAction] CRITICAL ERROR deleting chat for R_ID:${restaurantId}, Table:${tableNumber}.`, err);
      }
      throw new Error(`Failed to clear chat. Reason: ${err.message}`);
  }
}
