"use client";

import React, { useState, useEffect } from 'react';
import type { Order, PaymentSettings } from '@/types';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from "@/components/ui/button";
import { Utensils, ChefHat, CheckCircle, XCircle, ShoppingBag, Loader2, Hourglass, Check, Copy, CheckCircle2, MessageSquare, IndianRupee } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { formatDistanceToNowStrict, format } from 'date-fns';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import Image from 'next/image';
import { useToast } from '@/components/ui/use-toast';
import { Label } from '@/components/ui/label';

interface CustomerOrderTrackerDialogProps {
  orderId: string;
  restaurantId: string;
  paymentSettings?: PaymentSettings | null;
}

export function CustomerOrderTrackerDialog({ orderId, restaurantId, paymentSettings }: CustomerOrderTrackerDialogProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [order, setOrder] = useState<Order | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const { toast } = useToast();
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        if (isOpen && orderId && db) {
            setIsLoading(true);
            const orderRef = doc(db, 'orders', orderId);
            const unsubscribe = onSnapshot(orderRef, (docSnap) => {
                if (docSnap.exists()) {
                    setOrder({ id: docSnap.id, ...docSnap.data() } as Order);
                    setError(null);
                } else {
                    setError("Could not find your order details.");
                    setOrder(null);
                }
                setIsLoading(false);
            }, (err) => {
                console.error("Error listening to order updates:", err);
                setError("Failed to fetch real-time order status.");
                setIsLoading(false);
            });

            return () => unsubscribe();
        }
    }, [isOpen, orderId]);


    const getStatusInfo = () => {
        switch (order?.status) {
            case 'pending':
                return { text: "Order Sent to Kitchen", Icon: ShoppingBag, color: "text-gray-500", progress: 10 };
            case 'preparing':
                return { text: "Preparing Your Meal", Icon: ChefHat, color: "text-amber-500", progress: 50 };
            case 'served':
                return { text: "Your Order is Served!", Icon: Utensils, color: "text-blue-500", progress: 90 };
            case 'completed':
                return { text: "Order Completed", Icon: CheckCircle, color: "text-green-500", progress: 100 };
            case 'cancelled':
                return { text: "Order Cancelled", Icon: XCircle, color: "text-red-500", progress: 0 };
            default:
                return { text: "Loading Status...", Icon: Loader2, color: "text-gray-500", progress: 0 };
        }
    };

    const statusInfo = getStatusInfo();
    const { Icon } = statusInfo;
    
    let estimatedTimeText = "Estimating...";
    if (order?.estimatedReadyAt) {
        const estimatedDate = order.estimatedReadyAt.toDate();
        if (new Date() > estimatedDate && order.status === 'preparing') {
            estimatedTimeText = "Finishing up...";
        } else if (order.status === 'preparing') {
            estimatedTimeText = `Ready in ${formatDistanceToNowStrict(estimatedDate)}`;
        } else if (order.status === 'served' || order.status === 'completed') {
            estimatedTimeText = `Served at ${format(estimatedDate, 'p')}`;
        }
    }

    const copyToClipboard = (text: string) => {
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
        toast({ title: "UPI ID Copied", description: "You can now paste it in your payment app." });
    };

    const showPaymentSection = order?.paymentMethod === 'UPI' && order?.paymentStatus === 'pending';

    return (
        <>
            <div className="fixed bottom-24 right-6 z-50">
                <Button onClick={() => setIsOpen(true)} className="rounded-full shadow-lg" variant="secondary">
                    <Utensils className="mr-2 h-5 w-5"/> Track My Order
                </Button>
            </div>

            <Dialog open={isOpen} onOpenChange={setIsOpen}>
                <DialogContent className="max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Your Order Status</DialogTitle>
                        <DialogDescription>
                            Order ID: <span className="font-mono text-xs">{orderId.substring(0, 8)}...</span>
                        </DialogDescription>
                    </DialogHeader>
                    <div className="py-2">
                        {isLoading && !order ? (
                            <div className="flex justify-center items-center h-24">
                                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                            </div>
                        ) : error ? (
                            <p className="text-destructive text-center">{error}</p>
                        ) : order ? (
                            <div className="space-y-6">
                                <div className="flex flex-col items-center text-center">
                                    <Icon className={`h-16 w-16 mb-3 ${statusInfo.color}`} />
                                    <p className={`text-xl font-bold ${statusInfo.color}`}>{statusInfo.text}</p>
                                     {order.status === 'preparing' && (
                                        <p className="text-sm text-muted-foreground flex items-center gap-1.5 mt-1">
                                            <Hourglass className="h-4 w-4" /> {estimatedTimeText}
                                        </p>
                                    )}
                                </div>

                                <div className="space-y-4">
                                    <div className="flex items-center">
                                        <div className={`flex items-center justify-center h-8 w-8 rounded-full ${order.status === 'pending' || order.status === 'preparing' || order.status === 'served' || order.status === 'completed' ? 'bg-primary' : 'bg-muted'}`}>
                                            <Check className="h-5 w-5 text-primary-foreground" />
                                        </div>
                                        <p className="ml-4 font-medium">Order Placed</p>
                                    </div>
                                     <div className="flex items-center">
                                        <div className={`flex items-center justify-center h-8 w-8 rounded-full ${order.status === 'preparing' || order.status === 'served' || order.status === 'completed' ? 'bg-primary' : 'bg-muted'}`}>
                                            <Check className="h-5 w-5 text-primary-foreground" />
                                        </div>
                                        <p className="ml-4 font-medium">In the Kitchen</p>
                                    </div>
                                    <div className="flex items-center">
                                        <div className={`flex items-center justify-center h-8 w-8 rounded-full ${order.status === 'served' || order.status === 'completed' ? 'bg-primary' : 'bg-muted'}`}>
                                            <Check className="h-5 w-5 text-primary-foreground" />
                                        </div>
                                        <p className="ml-4 font-medium">Served to Table</p>
                                    </div>
                                </div>

                                <Progress value={statusInfo.progress} className="w-full h-2" />

                                {showPaymentSection && (
                                    <div className="mt-6 p-4 rounded-xl border border-primary/20 bg-primary/5 space-y-4 animate-in fade-in slide-in-from-bottom-2">
                                        <div className="flex items-center justify-center gap-2 text-primary font-bold">
                                            <IndianRupee className="h-5 w-5" />
                                            <span>Payment Pending (₹{order.totalAmount.toFixed(2)})</span>
                                        </div>
                                        
                                        <p className="text-xs text-center text-muted-foreground italic">
                                            Please complete the payment using the details below.
                                        </p>

                                        {paymentSettings?.paymentQRCodeUrl ? (
                                            <div className="flex flex-col items-center gap-2">
                                                <div className="relative h-40 w-48 rounded-lg overflow-hidden border-4 border-white shadow-md bg-white">
                                                    <Image 
                                                        src={paymentSettings.paymentQRCodeUrl} 
                                                        alt="Payment QR" 
                                                        fill 
                                                        className="object-contain" 
                                                        unoptimized={true}
                                                    />
                                                </div>
                                                <p className="text-[10px] text-muted-foreground">Scan to Pay Now</p>
                                            </div>
                                        ) : (
                                            <div className="text-center py-4 bg-muted/50 rounded-lg border border-dashed border-muted-foreground/30">
                                                <p className="text-xs text-muted-foreground">Ask staff for the payment QR code</p>
                                            </div>
                                        )}

                                        {paymentSettings?.upiId && (
                                            <div className="space-y-2">
                                                <Label className="text-xs text-muted-foreground">UPI ID</Label>
                                                <div className="flex items-center gap-2 p-2 bg-background border rounded-lg group">
                                                    <code className="flex-1 text-xs font-mono break-all text-primary font-bold">{paymentSettings.upiId}</code>
                                                    <Button 
                                                        variant="ghost" 
                                                        size="icon" 
                                                        className="h-8 w-8 shrink-0" 
                                                        onClick={() => copyToClipboard(paymentSettings.upiId!)}
                                                    >
                                                        {copied ? <CheckCircle2 className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
                                                    </Button>
                                                </div>
                                            </div>
                                        )}
                                        
                                        <p className="text-[10px] text-center text-muted-foreground font-medium">
                                            Once you pay, the staff will confirm and update your status.
                                        </p>
                                    </div>
                                )}
                            </div>
                        ) : null}
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}
