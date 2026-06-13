
'use server';
/**
 * @fileOverview A server-side utility for creating new Restaurant Admin users.
 * This function handles creating a Firebase Authentication user, setting appropriate custom claims,
 * and creating a restaurant document in Firestore. It is now secured with a server-side
 * authorization check to ensure only superadmins can execute it.
 */

import { z } from 'zod';
import { adminAuth, adminFirestore, AdminTimestamp } from '@/lib/firebase/admin/config';
import { verifySuperAdmin } from '@/lib/firebase/admin/auth';

const strongPasswordSchema = z.string()
  .min(8, "Password must be at least 8 characters long.")
  .regex(/[A-Z]/, "Password must contain at least one uppercase letter.")
  .regex(/[a-z]/, "Password must contain at least one lowercase letter.")
  .regex(/\d/, "Password must contain at least one number.")
  .regex(/[^A-Za-z0-9]/, "Password must contain at least one special character.");


const CreateUserInputSchema = z.object({
  userName: z.string().min(2, "User's name must be at least 2 characters."),
  email: z.string().email("Please enter a valid email address."),
  password: strongPasswordSchema,
});
export type CreateUserInput = z.infer<typeof CreateUserInputSchema>;

const CreateUserOutputSchema = z.object({
  userId: z.string().describe("The UID of the newly created user."),
  message: z.string().describe("A success message confirming creation."),
});
export type CreateUserOutput = z.infer<typeof CreateUserOutputSchema>;


export async function createUser(input: CreateUserInput): Promise<CreateUserOutput> {
    // 1. Authorization: Ensure the caller is a superadmin FIRST.
    await verifySuperAdmin();
    
    // 2. Validation
    const validationResult = CreateUserInputSchema.safeParse(input);
    if (!validationResult.success) {
      const firstError = validationResult.error.errors[0].message;
      throw new Error(firstError);
    }
    
    const { userName, email, password } = validationResult.data;

    const auth = adminAuth;
    const firestore = adminFirestore;

    try {
      // 3. Execution
      const newUserRecord = await auth.createUser({
        email: email,
        password: password,
        displayName: userName,
        emailVerified: false,
        disabled: false,
      });

      const newUserId = newUserRecord.uid;
      const finalRestaurantId = newUserId; // The user's UID is the new restaurant's ID

      await auth.setCustomUserClaims(newUserId, {
        role: "restaurant_admin",
        restaurantId: finalRestaurantId,
      });

      const restaurantDocRef = firestore.collection("restaurants").doc(finalRestaurantId);
      await restaurantDocRef.set({
        id: finalRestaurantId,
        name: userName, // The restaurant name is the user's name
        ownerEmail: email,
        createdAt: AdminTimestamp.now(),
        isActive: true,
        plan: "free",
        lastActive: null,
        updatedAt: AdminTimestamp.now(),
      });

      return {
        userId: newUserId,
        message: `Restaurant Admin "${userName}" created successfully. Restaurant ID: ${finalRestaurantId}`,
      };

    } catch (e: unknown) {
      const error = e as { code?: string; message: string };
      // Log detailed error for developers
      if (process.env.NODE_ENV === "development") {
        console.error('[CreateUserAction] ERROR during execution:', error);
      }
      
      // For production, throw a generic error to prevent leaking implementation details.
      if (error.code === 'auth/email-already-exists') {
        throw new Error(`The email address ${email} is already in use by another account.`);
      }
      throw new Error('An unexpected error occurred while creating the user.');
    }
}
