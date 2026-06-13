import { ref, uploadBytes, getDownloadURL, deleteObject, SettableMetadata } from "firebase/storage";
import { storage } from "./config";

/**
 * @fileOverview Storage utilities with explicit metadata to satisfy security rules.
 */

export const uploadImageAndGetURL = async (file: File, path: string): Promise<string> => {
  if (!file) throw new Error("No file provided.");
  if (!path) throw new Error("Storage path is required.");

  const fileExtension = file.name.split('.').pop();
  const uniqueFileName = `${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExtension}`;
  const storageRef = ref(storage, `${path}/${uniqueFileName}`);
  
  // Pass explicit contentType metadata to satisfy Security Rules (validImage())
  const metadata: SettableMetadata = {
    contentType: file.type,
  };

  try {
    const snapshot = await uploadBytes(storageRef, file, metadata);
    const downloadURL = await getDownloadURL(snapshot.ref);
    return downloadURL;
  } catch (e: any) {
    console.error(`[storage] Error uploading to ${path}:`, e);
    
    if (e.code === 'storage/unauthorized') {
      throw new Error("Permission Denied: Ensure you are logged in and uploading to the correct path.");
    }
    
    throw new Error(e.message || "Upload failed. Check your connection.");
  }
};

export const deleteImageByUrl = async (imageUrl: string): Promise<void> => {
  if (!imageUrl || imageUrl.includes("placehold.co") || imageUrl.startsWith("blob:")) return;
  try {
    const imageRef = ref(storage, imageUrl);
    await deleteObject(imageRef);
  } catch (e: any) {
    if (e.code !== 'storage/object-not-found') {
      console.warn("[storage] Deletion failed:", e.message);
    }
  }
};
