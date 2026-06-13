
'use server';
/**
 * @fileOverview A server-side utility for updating a restaurant's subscription details.
 * This is a standard Next.js Server Action that uses the Admin SDK.
 * It is secured with a server-side authorization check to ensure only
 * a super admin can execute it.
 */

import { z } from 'zod';
import { adminFirestore, AdminTimestamp } from '@/lib/firebase/admin/config';
import { verifySuperAdmin } from '@/lib/firebase/admin/auth';
import { isValid, parseISO, isBefore } from "date-fns";


const optionalDateStringSchema = z.preprocess(
  (arg) => (arg === "" || arg === undefined ? null : arg),
  z.string().nullable().refine(val => val === null || /^\d{4}-\d{2}-\d{2}$/.test(val), {
    message: "Date must be in YYYY-MM-DD format or empty.",
  })
);

const UpdateSubscriptionInputSchema = z.object({
  restaurantId: z.string().min(1, "Restaurant ID is required."),
  plan: z.enum(["free", "trial", "pro"]),
  startDate: optionalDateStringSchema,
  endDate: optionalDateStringSchema,
  isActive: z.boolean(),
}).refine(data => {
  if (data.startDate && data.endDate) {
    const start = parseISO(data.startDate);
    const end = parseISO(data.endDate);
    if (isValid(start) && isValid(end)) {
        return !isBefore(end, start);
    }
  }
  return true;
}, {
  message: "End date cannot be before start date.",
  path: ["endDate"],
});
export type UpdateSubscriptionInput = z.infer<typeof UpdateSubscriptionInputSchema>;

const UpdateSubscriptionOutputSchema = z.object({
  success: z.boolean(),
  message: z.string(),
});
export type UpdateSubscriptionOutput = z.infer<typeof UpdateSubscriptionOutputSchema>;


export async function updateRestaurantSubscription(input: UpdateSubscriptionInput): Promise<UpdateSubscriptionOutput> {
    // 1. Authorization: Ensure the caller is a superadmin FIRST.
    await verifySuperAdmin();
    
    // 2. Validation
    const validationResult = UpdateSubscriptionInputSchema.safeParse(input);
    if (!validationResult.success) {
      throw new Error(validationResult.error.errors[0].message);
    }
    const { restaurantId, plan, startDate, endDate, isActive } = validationResult.data;
    const restaurantRef = adminFirestore.collection("restaurants").doc(restaurantId);

    try {
      // 3. Execution - Defensive date handling
      const startDateValue = startDate && isValid(parseISO(startDate)) ? AdminTimestamp.fromDate(parseISO(startDate)) : null;
      const endDateValue = endDate && isValid(parseISO(endDate)) ? AdminTimestamp.fromDate(parseISO(endDate)) : null;

      const subscriptionUpdateData: any = {
        'subscription.plan': plan,
        'subscription.isActive': isActive,
        'subscription.startDate': startDateValue,
        'subscription.endDate': endDateValue,
        'subscription.updatedAt': AdminTimestamp.now(),
      };
      
      const mainRestaurantUpdateData: any = {
         'isActive': isActive, // The main restaurant status mirrors the subscription status
         'updatedAt': AdminTimestamp.now(),
      };

      // Perform a batch write to update both subscription and main restaurant doc atomically.
      const batch = adminFirestore.batch();
      batch.update(restaurantRef, { ...subscriptionUpdateData, ...mainRestaurantUpdateData });
      await batch.commit();

      return { success: true, message: `Subscription for restaurant ID ${restaurantId} updated successfully.` };

    } catch (error: unknown) {
      const err = error as Error & { code?: string };
      if (process.env.NODE_ENV === "development") {
        console.error(`[UpdateSubscriptionAction] CRITICAL ERROR updating subscription for R_ID: ${restaurantId}.`, err);
      }
      throw new Error(`Failed to update subscription for restaurant ${restaurantId}. Reason: ${err.message}`);
    }
}

    
