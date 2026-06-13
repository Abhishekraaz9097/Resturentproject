import { adminFirestore, adminAuth } from '@/lib/firebase/admin/config';
import { cookies } from 'next/headers';
import type { MenuSession } from '@/types';
import { Card, CardContent, CardTitle, CardDescription } from '@/components/ui/card';
import { AlertTriangle, Clock, ShieldAlert } from 'lucide-react';
import MenuPageClientContent from '@/components/customer/menu-page-client-content';
import { getRestaurantMenuDataForServer } from '@/lib/firebase/admin/menu-data';

interface SessionMenuPageProps {
  params: Promise<{
    sessionId: string;
  }>;
}

function ErrorDisplay({ title, message, icon: Icon = AlertTriangle }: { title: string, message: string, icon?: any }) {
  return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50 p-4">
          <Card className="w-full max-w-md mx-auto shadow-2xl border-destructive/20 overflow-hidden">
              <div className="h-2 bg-destructive" />
              <CardContent className="p-8 text-center">
                   <div className="flex flex-col items-center gap-4">
                      <div className="p-4 bg-destructive/10 rounded-full">
                        <Icon className="h-12 w-12 text-destructive" />
                      </div>
                      <div>
                          <CardTitle className="text-2xl font-bold text-foreground">{title}</CardTitle>
                          <CardDescription className="text-muted-foreground mt-2 text-base">
                              {message}
                          </CardDescription>
                      </div>
                  </div>
              </CardContent>
          </Card>
      </div>
  );
}

export default async function SessionMenuPage({ params }: SessionMenuPageProps) {
  // Next.js 16 requirements: await params and cookies
  const { sessionId } = await params;
  const cookieStore = await cookies();
  const idToken = cookieStore.get('firebaseIdToken')?.value;
  let requestUid: string = "";

  try {
    if (!idToken) {
      return <ErrorDisplay title="Security Blocked" message="Please enable cookies and scan the QR code again." />;
    }
    const decodedToken = await adminAuth.verifyIdToken(idToken, true);
    requestUid = decodedToken.uid;
  } catch (error) {
    return <ErrorDisplay title="Session Expired" message="Your security token is invalid. Please re-scan." icon={ShieldAlert} />;
  }

  try {
    const sessionDocRef = adminFirestore.collection('menuSessions').doc(sessionId);
    const sessionDocSnap = await sessionDocRef.get();

    if (!sessionDocSnap.exists) {
      return <ErrorDisplay title="Invalid Link" message="Please scan the official QR code at your table." />;
    }
    
    const sessionData = sessionDocSnap.data() as MenuSession;

    if (sessionData.device_uid !== requestUid) {
        return <ErrorDisplay title="Access Denied" message="This session is locked to another device." icon={ShieldAlert} />;
    }
    
    const now = new Date();
    // Serialization safety: checking toDate existence
    const expiresAt = sessionData.expiresAt;
    const expiryDate = expiresAt ? (typeof (expiresAt as any).toDate === 'function' ? (expiresAt as any).toDate() : new Date(expiresAt as any)) : new Date(0);
    
    if (now > expiryDate) {
       return <ErrorDisplay title="Session Expired" message="Links expire after 15 minutes for security. Please re-scan." icon={Clock} />;
    }

    if (sessionData.status !== 'active') {
        return <ErrorDisplay title="Session Inactive" message="This table session has been closed." />;
    }
    
    const { restaurantDetails, brandingSettings, paymentSettings, menuItems } = await getRestaurantMenuDataForServer(sessionData.restaurantId);

    if (!restaurantDetails || !restaurantDetails.isActive) {
      return <ErrorDisplay title="Restaurant Closed" message="This restaurant is currently not accepting orders." />;
    }
    
    return (
      <MenuPageClientContent
        restaurant={restaurantDetails}
        branding={brandingSettings}
        paymentSettings={paymentSettings}
        menuItems={menuItems}
        tableNumber={sessionData.tableNumber}
        sessionId={sessionId}
      />
    );

  } catch (error: any) {
    return <ErrorDisplay title="Internal Server Error" message="We're having trouble connecting. Please scan again." />;
  }
}
