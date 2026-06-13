
import {
  Auth,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  UserCredential,
  createUserWithEmailAndPassword as firebaseCreateUserWithEmailAndPassword, // Renamed import
} from "firebase/auth";
import { auth as firebaseAuthInstance } from "./config"; // Use the initialized auth instance

interface LoginCredentials {
  email: string;
  password: string;
}

export const loginWithEmail = async (
  credentials: LoginCredentials,
  authInstance: Auth = firebaseAuthInstance
): Promise<UserCredential> => {
  if (process.env.NODE_ENV === "development") {
    console.log(`[Auth] Attempting Firebase authentication for email: ${credentials.email}`);
  }
  try {
    const userCredential = await signInWithEmailAndPassword(
      authInstance,
      credentials.email,
      credentials.password
    );

    // The onAuthStateChanged listener in FirebaseProvider is now the single source of truth
    // for handling token refreshes and setting cookies. Removing the redundant token refresh
    // here simplifies the logic and prevents potential race conditions.

    if (process.env.NODE_ENV === "development") {
      console.log(`[Auth] Firebase authentication successful for UID: ${userCredential.user.uid}. The app will now verify authorization status.`);
    }
    return userCredential;
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      console.error(`[Auth] Firebase authentication failed for email ${credentials.email}:`, error);
    }
    throw error; // Re-throw to be handled by the caller
  }
};

export const signUpWithEmail = async (
  credentials: LoginCredentials,
  authInstance: Auth = firebaseAuthInstance
): Promise<UserCredential> => {
  try {
    const userCredential = await firebaseCreateUserWithEmailAndPassword(
      authInstance,
      credentials.email,
      credentials.password
    );
    return userCredential;
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      console.error("Error signing up user:", error);
    }
    throw error;
  }
};

export const logout = async (authInstance: Auth = firebaseAuthInstance): Promise<void> => {
  try {
    await firebaseSignOut(authInstance);
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      console.error("Error logging out:", error);
    }
    throw error;
  }
};
