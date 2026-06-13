"use client";

import React, { useState, useEffect, useCallback } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { useToast } from "@/components/ui/use-toast";
import { LinkIcon as LinkChainIcon, Copy, UploadCloud, Settings, Loader2, Landmark, ImagePlus, Building, AlertTriangle, Lock } from "lucide-react";
import { getPaymentSettings, setPaymentSettings as savePaymentSettingsFirestore, getBrandingSettings, setBrandingSettings as saveBrandingSettingsFirestore, getAllRestaurants, getRestaurantById } from "@/lib/firebase/firestore";
import type { PaymentSettings as PaymentSettingsType, BrandingSettings as BrandingSettingsType, Restaurant } from "@/types";
import { useAuth } from "@/components/providers";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { uploadImageAndGetURL, deleteImageByUrl } from "@/lib/firebase/storage";

const PLACEHOLDER_PAYMENT_QR_IMAGE = "https://placehold.co/300x300.png?text=Payment+QR";
const PLACEHOLDER_LOGO_IMAGE = "https://placehold.co/300x150.png?text=Restaurant+Logo";

export default function UtilitiesPage() {
  const { user, loading: authLoading } = useAuth();
  const { toast } = useToast();

  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [isLoadingRestaurants, setIsLoadingRestaurants] = useState(false);
  const [selectedRestaurantIdForSuperAdmin, setSelectedRestaurantIdForSuperAdmin] = useState<string | null>(null);
  const [activeRestaurantId, setActiveRestaurantId] = useState<string | null>(null);

  const [tableNumber, setTableNumber] = useState<string>("");
  const [generatedUrl, setGeneratedUrl] = useState<string>("");

  const [upiIdInput, setUpiIdInput] = useState<string>("");
  const [currentPaymentQRCodeUrl, setCurrentPaymentQRCodeUrl] = useState<string | null>(PLACEHOLDER_PAYMENT_QR_IMAGE);
  const [selectedPaymentQRCodeFile, setSelectedPaymentQRCodeFile] = useState<File | null>(null);
  const [isSavingPaymentSettings, setIsSavingPaymentSettings] = useState(false);

  const [currentRestaurantLogoUrl, setCurrentRestaurantLogoUrl] = useState<string | null>(PLACEHOLDER_LOGO_IMAGE);
  const [selectedRestaurantLogoFile, setSelectedRestaurantLogoFile] = useState<File | null>(null);
  const [isSavingBrandingSettings, setIsSavingBrandingSettings] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (user) {
      if (user.role === 'superadmin') {
        setActiveRestaurantId(selectedRestaurantIdForSuperAdmin);
      } else if (user.role === 'restaurant_admin' && user.restaurantId) {
        setActiveRestaurantId(user.restaurantId);
      }
    }
  }, [user, authLoading, selectedRestaurantIdForSuperAdmin]);

  useEffect(() => {
    if (user?.role === 'superadmin' && !authLoading) {
      const fetchRestaurantsForSelector = async () => {
        setIsLoadingRestaurants(true);
        try {
          const fetched = await getAllRestaurants();
          setRestaurants(fetched);
          if (fetched.length > 0 && !selectedRestaurantIdForSuperAdmin) {
            setSelectedRestaurantIdForSuperAdmin(fetched[0].id);
          }
        } catch (error) {
          toast({ variant: "destructive", title: "Error", description: "Could not load restaurants."});
        } finally {
          setIsLoadingRestaurants(false);
        }
      };
      fetchRestaurantsForSelector();
    }
  }, [user, authLoading, toast, selectedRestaurantIdForSuperAdmin]); 

  useEffect(() => {
    if (authLoading || !activeRestaurantId) return;

    const fetchInitialSettings = async () => {
      try {
        const [fetchedPaymentSettings, fetchedBrandingSettings] = await Promise.all([
          getPaymentSettings(activeRestaurantId),
          getBrandingSettings(activeRestaurantId),
        ]);
        
        if (fetchedPaymentSettings) {
          setUpiIdInput(fetchedPaymentSettings.upiId || "");
          setCurrentPaymentQRCodeUrl(fetchedPaymentSettings.paymentQRCodeUrl || PLACEHOLDER_PAYMENT_QR_IMAGE);
        }

        if (fetchedBrandingSettings) {
          setCurrentRestaurantLogoUrl(fetchedBrandingSettings.restaurantLogoUrl || PLACEHOLDER_LOGO_IMAGE);
        }
      } catch (err) {
          console.error("Error fetching settings:", err);
      }
    };
    
    fetchInitialSettings();
  }, [activeRestaurantId, authLoading]);

  const handleGenerateStaticUrl = useCallback(() => {
    if (!tableNumber || !activeRestaurantId) return;
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const url = `${origin}/menu/table/${tableNumber}?rid=${activeRestaurantId}`;
    setGeneratedUrl(url);
  }, [tableNumber, activeRestaurantId]);

  const handleCopyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "Copied!" });
  };

  const handleSavePaymentSettings = async () => {
    if (!activeRestaurantId) return;
    setIsSavingPaymentSettings(true);
    try {
      let qrUrl = currentPaymentQRCodeUrl;
      if (selectedPaymentQRCodeFile) {
        // Updated Path: restaurants/{id}/public/payments to match storage rules
        qrUrl = await uploadImageAndGetURL(selectedPaymentQRCodeFile, `restaurants/${activeRestaurantId}/public/payments`);
      }
      await savePaymentSettingsFirestore(activeRestaurantId, {
        upiId: upiIdInput,
        paymentQRCodeUrl: qrUrl || undefined,
      });
      toast({ title: "Payment Settings Saved" });
    } finally {
      setIsSavingPaymentSettings(false);
    }
  };

  const handleSaveBrandingSettings = async () => {
    if (!activeRestaurantId) return;
    setIsSavingBrandingSettings(true);
    try {
      let logoUrl = currentRestaurantLogoUrl;
      if (selectedRestaurantLogoFile) {
        // Updated Path: restaurants/{id}/public/branding to match storage rules
        logoUrl = await uploadImageAndGetURL(selectedRestaurantLogoFile, `restaurants/${activeRestaurantId}/public/branding`);
      }
      await saveBrandingSettingsFirestore(activeRestaurantId, {
        restaurantLogoUrl: logoUrl || undefined,
      });
      toast({ title: "Branding Settings Saved" });
    } finally {
      setIsSavingBrandingSettings(false);
    }
  };

  if (authLoading) {
    return <div className="flex justify-center p-20"><Loader2 className="animate-spin h-10 w-10 text-primary" /></div>;
  }

  return (
    <div className="container mx-auto py-8 space-y-8">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="h-6 w-6 text-primary" /> Utilities & Settings
          </CardTitle>
        </CardHeader>
        {user?.role === 'superadmin' && (
          <CardContent>
            <Label className="mb-2 block">Switch Restaurant View</Label>
            <Select value={selectedRestaurantIdForSuperAdmin || ""} onValueChange={setSelectedRestaurantIdForSuperAdmin}>
              <SelectTrigger>
                <SelectValue placeholder="Select restaurant" />
              </SelectTrigger>
              <SelectContent>
                {restaurants.map(r => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </CardContent>
        )}
      </Card>

      <div className="grid gap-8 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Table QR Generator</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <Input type="number" placeholder="Table Number" value={tableNumber} onChange={e => setTableNumber(e.target.value)} />
            <Button onClick={handleGenerateStaticUrl} className="w-full">Generate URL</Button>
            {generatedUrl && (
              <div className="p-3 bg-muted rounded flex items-center justify-between">
                <code className="text-xs truncate">{generatedUrl}</code>
                <Button size="icon" variant="ghost" onClick={() => handleCopyToClipboard(generatedUrl)}><Copy className="h-4 w-4" /></Button>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Payment Configuration</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <Label>UPI ID</Label>
            <Input value={upiIdInput} onChange={e => setUpiIdInput(e.target.value)} placeholder="restaurant@upi" />
            <Button onClick={handleSavePaymentSettings} disabled={isSavingPaymentSettings} className="w-full">
              {isSavingPaymentSettings ? <Loader2 className="animate-spin h-4 w-4" /> : <UploadCloud className="mr-2 h-4 w-4" />}
              Save Payment Info
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
