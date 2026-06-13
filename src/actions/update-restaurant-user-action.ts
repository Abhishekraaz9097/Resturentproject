
'use server';
/**
 * @fileOverview A server-side utility for updating a restaurant owner's authentication credentials.
 * It is now secured with a server-side authorization check to ensure only superadmins can execute it.
 */

import { z } from 'zod';
import { adminAuth, adminFirestore } from '@/lib/firebase/admin/config';
import { verifySuperAdmin } from '@/lib/firebase/admin/auth';

// Define a reusable, strong password schema
const passwordSchema = z.string()
  .min(8, "Password must be at least 8 characters long.")
  .regex(/[A-Z]/, "Password must contain at least one uppercase letter.")
  .regex(/[a-z]/, "Password must contain at least one lowercase letter.")
  .regex(/[0-9]/, "Password must contain at least one number.")
  .regex(/[^A-Za-z0-9]/, "Password must contain at least one special character.");

const UpdateRestaurantUserInputSchema = z.object({
  restaurantId: z.string().min(1, "Restaurant ID is required."),
  newEmail: z.string().email("Please provide a valid email address.").optional(),
  newPassword: passwordSchema.optional(),
}).refine(data => data.newEmail || data.newPassword, {
  message: "Either a new email or a new password must be provided.",
});
export type UpdateRestaurantUserInput = z.infer<typeof UpdateRestaurantUserInputSchema>;

const UpdateRestaurantUserOutputSchema = z.object({
  success: z.boolean(),
  message: z.string(),
});
export type UpdateRestaurantUserOutput = z.infer<typeof UpdateRestaurantUserOutputSchema>;

export async function updateRestaurantUser(input: UpdateRestaurantUserInput): Promise<UpdateRestaurantUserOutput> {
  // 1. Authorization: Ensure the caller is a superadmin FIRST.
  await verifySuperAdmin();
  
  // 2. Validation
  const validationResult = UpdateRestaurantUserInputSchema.safeParse(input);
  if (!validationResult.success) {
      const firstError = validationResult.error.errors[0].message;
      throw new Error(firstError);
  }
  const { restaurantId, newEmail, newPassword } = validationResult.data;

  const updatePayload: { email?: string; password?: string } = {};
  if (newEmail) updatePayload.email = newEmail;
  if (newPassword) updatePayload.password = newPassword;

  try {
    // 3. Execution
    await adminAuth.updateUser(restaurantId, updatePayload);
    
    if (newEmail) {
      const restaurantDocRef = adminFirestore.collection("restaurants").doc(restaurantId);
      await restaurantDocRef.update({ ownerEmail: newEmail });
    }

    return {
      success: true,
      message: "Restaurant user credentials updated successfully.",
    };
  } catch (e: unknown) {
    const error = e as { code?: string; message: string };
    if (process.env.NODE_ENV === "development") {
      console.error(`[UpdateUserAction] CRITICAL ERROR updating user ${restaurantId}:`, error);
    }
    
    // Throw a more generic error to the client to avoid leaking information.
    if (error.code === 'auth/email-already-exists') {
      throw new Error("The new email address is already in use by another account.");
    }
    throw new Error("An unexpected error occurred while updating credentials.");
  }
}
