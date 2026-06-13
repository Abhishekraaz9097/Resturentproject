'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { generateMenuSession } from '@/actions/generate-menu-session-action';
import { Loader2, AlertTriangle, WifiOff } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/components/providers';
import { Button } from '@/components/ui/button';

export default function TableRedirectPage() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const { user, loading: authLoading } = useAuth();

  const tableNumber = Array.isArray(params.tableNumber) ? params.tableNumber[0] : params.tableNumber;
  const restaurantId = searchParams.get('rid');

  const createSessionAndRedirect = useCallback(async () => {
    if (!restaurantId || !tableNumber) {
      setError('Invalid QR code. Restaurant or table information is missing.');
      setIsLoading(false);
      return;
    }

    if (!user?.uid) {
      setError('Could not establish a secure connection. Please refresh.');
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const { sessionId } = await generateMenuSession({ restaurantId, tableNumber, deviceUid: user.uid });
      router.replace(`/menu/session/${sessionId}`);
    } catch (e: any) {
      setError(e.message || 'Could not start a secure session.');
      setIsLoading(false);
    }
  }, [restaurantId, tableNumber, router, user]);

  useEffect(() => {
    if (!authLoading) {
      createSessionAndRedirect();
    }
  }, [authLoading, createSessionAndRedirect]);

  if (error) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background p-4">
        <Card className="max-w-md border-destructive shadow-lg">
            <CardHeader>
                <CardTitle className="text-destructive flex items-center gap-2">
                    <AlertTriangle /> Session Error
                </CardTitle>
            </CardHeader>
            <CardContent className="text-center">
                <p className="mb-4">{error}</p>
                <Button onClick={createSessionAndRedirect} className="mt-4">
                  <WifiOff className="mr-2 h-4 w-4" /> Try Again
                </Button>
            </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-full flex-col items-center justify-center bg-background">
      <Loader2 className="h-10 w-10 animate-spin text-primary" />
      <p className="mt-4 text-lg text-muted-foreground">Connecting securely...</p>
    </div>
  );
}
