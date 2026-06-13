
'use server';
import 'server-only';

import { z } from 'zod';
import { adminFirestore, AdminTimestamp } from '@/lib/firebase/admin/config';
import { addMinutes } from 'date-fns';
import type { MenuSession } from '@/types';

const GenerateMenuSessionInputSchema = z.object({
  restaurantId: z.string().min(1),
  tableNumber: z.string().min(1),
  deviceUid: z.string().min(1, "Device UID is required for session security."),
});
type GenerateMenuSessionInput = z.infer<typeof GenerateMenuSessionInputSchema>;

const GenerateMenuSessionOutputSchema = z.object({
  sessionId: z.string(),
});
type GenerateMenuSessionOutput = z.infer<typeof GenerateMenuSessionOutputSchema>;

/**
 * The duration for which a menu session is valid (15 minutes).
 */
const SESSION_DURATION_MINUTES = 15;

export async function generateMenuSession(
  input: GenerateMenuSessionInput
): Promise<GenerateMenuSessionOutput> {
  const validationResult = GenerateMenuSessionInputSchema.safeParse(input);
  if (!validationResult.success) {
    throw new Error(validationResult.error.errors[0].message);
  }

  const { restaurantId, tableNumber, deviceUid } = validationResult.data;
  const now = new Date();
  const sessionsRef = adminFirestore.collection('menuSessions');

  /**
   * SECURITY CHECK: Look for an existing, active, non-expired session for this specific table.
   * This allows the same device to "restore" their session if they re-scan.
   */
  const activeSessionQuery = sessionsRef
    .where('restaurantId', '==', restaurantId)
    .where('status', '==', 'active')
    .where('tableNumber', '==', tableNumber)
    .where('expiresAt', '>', AdminTimestamp.fromDate(now))
    .limit(1);

  const activeSessionSnap = await activeSessionQuery.get();

  if (!activeSessionSnap.empty) {
    const existingSession = activeSessionSnap.docs[0].data() as MenuSession;
    
    // RESTORE LOGIC: If it's the SAME device, just return the existing session ID.
    if (existingSession.device_uid === deviceUid) {
      return { sessionId: activeSessionSnap.docs[0].id };
    } else {
      /**
       * ANTI-THEFT LOGIC: If another device is trying to access an active table, block it.
       * This prevents multiple people from conflicting on one table session.
       */
      throw new Error(`Table ${tableNumber} is currently in use. Please wait for the previous session to expire or ask staff for help.`);
    }
  }

  // No active session found, create a brand new one bound to this device.
  try {
    const sessionRef = sessionsRef.doc();
    const expiresAt = addMinutes(now, SESSION_DURATION_MINUTES);

    await sessionRef.set({
      restaurantId: restaurantId,
      tableNumber: tableNumber,
      createdAt: AdminTimestamp.fromDate(now),
      expiresAt: AdminTimestamp.fromDate(expiresAt),
      device_uid: deviceUid, // This locks the session to the device UID.
      status: 'active',
    });

    return { sessionId: sessionRef.id };
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
        console.error('[GenerateMenuSessionAction] Failed to create new session:', error);
    }
    throw new Error('Could not start a secure menu session. Please try again.');
  }
}
