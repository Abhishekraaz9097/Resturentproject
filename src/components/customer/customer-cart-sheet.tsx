
"use client";

import React, { useState } from 'react';
import { useCart } from '@/contexts/cart-context';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger, SheetFooter, SheetDescription } from '@/components/ui/sheet';
import { ShoppingCart, Minus, Plus, Trash2, IndianRupee, MessageSquare, Phone, User, Utensils, Send, GlassWater, BellRing, Sparkles, FileText, HandHelping, Copy, CheckCircle2, Loader2, CircleMinus, CirclePlus } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import Image from 'next/image';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { useToast } from '@/components/ui/use-toast';
import { sendChatMessage } from '@/lib/firebase/firestore';
import { CustomerOrderTrackerDialog } from '@/components/customer/customer-order-tracker-dialog';
import type { PaymentSettings } from '@/types';
import { useAuth } from '@/components/providers';

interface CustomerCartSheetProps {
  restaurantId: string;
  tableNumber: string | null;
  sessionId: string;
  paymentSettings: PaymentSettings | null;
}

export function CustomerCartSheet({ restaurantId, tableNumber, sessionId, paymentSettings }: CustomerCartSheetProps) {
    const { user } = useAuth();
    const { cart, removeFromCart, updateQuantity, getTotalAmount, getItemCount, placeOrderContext, clearCart, lastPlacedOrderId, setLastPlacedOrderId } = useCart();
    const [isSheetOpen, setIsSheetOpen] = useState(false);
    const [isCheckout, setIsCheckout] = useState(false);
    const [isPlacingOrder, setIsPlacingOrder] = useState(false);
    const { toast } = useToast();
    
    const [isServiceSheetOpen, setIsServiceSheetOpen] = useState(false);
    const [isSendingServiceRequest, setIsSendingServiceRequest] = useState(false);

    const [customerName, setCustomerName] = useState('');
    const [phoneNumber, setPhoneNumber] = useState('');
    const [specialInstructions, setSpecialInstructions] = useState('');
    const [paymentMethod, setPaymentMethod] = useState<'CashOnDelivery' | 'UPI'>('CashOnDelivery');
    
    const [copied, setCopied] = useState(false);

    const itemCount = getItemCount();

    const handlePlaceOrder = async () => {
        if (!tableNumber || !sessionId) {
            toast({ variant: "destructive", title: "Session Error", description: "Your session is invalid. Please scan the QR code again."});
            return;
        }
        if (!customerName.trim()) {
            toast({ variant: "destructive", title: "Missing Name", description: "Please enter your name to place the order." });
            return;
        }

        setIsPlacingOrder(true);
        try {
            const result = await placeOrderContext(
                { name: customerName, phoneNumber: phoneNumber || 'N/A' },
                [tableNumber],
                restaurantId,
                specialInstructions,
                paymentMethod,
                sessionId
            );

            if (result.success && result.orderId) {
                toast({ title: "Order Placed!", description: "Your delicious meal is being prepared." });
                setLastPlacedOrderId(result.orderId);
                setIsSheetOpen(false);
                setIsCheckout(false);
                clearCart();
            } else {
                throw new Error(String(result.error || "Order placement failed without error details."));
            }
        } catch (error: any) {
            console.error("[Cart] Placement failed:", error);
            toast({ 
                variant: "destructive", 
                title: "Order Failed", 
                description: error.message || "Could not place your order. Please try again or inform our staff.",
                duration: 8000
            });
        } finally {
            setIsPlacingOrder(false);
        }
    };

    const handleServiceRequest = async (requestType: string, detail: string) => {
        if (!tableNumber || !user?.uid) return;
        setIsSendingServiceRequest(true);
        try {
            await sendChatMessage(restaurantId, tableNumber, `[${requestType}] ${detail}`, 'customer', 'Customer', user.uid);
            toast({ title: 'Request Sent!', description: 'The staff has been notified.' });
            setIsServiceSheetOpen(false);
        } catch (error) {
            toast({ variant: 'destructive', title: 'Error', description: 'Could not send request.' });
        } finally {
            setIsSendingServiceRequest(false);
        }
    };

    const copyToClipboard = (text: string) => {
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
        toast({ title: "UPI ID Copied", description: "Now you can paste it in your UPI app." });
    };
    
    return (
        <>
            <div className="fixed bottom-6 right-6 z-50 flex flex-col items-center gap-3">
                 <Sheet open={isServiceSheetOpen} onOpenChange={setIsServiceSheetOpen}>
                    <SheetTrigger asChild>
                       <Button variant="default" className="rounded-full h-14 w-14 shadow-lg bg-secondary text-secondary-foreground hover:bg-secondary/80">
                            <BellRing className="h-7 w-7" />
                        </Button>
                    </SheetTrigger>
                    <SheetContent>
                        <SheetHeader>
                            <SheetTitle>Request Service</SheetTitle>
                            <SheetDescription>Need something? Let our staff know.</SheetDescription>
                        </SheetHeader>
                        <div className="py-4 space-y-3">
                           <Button className="w-full justify-start" variant="outline" size="lg" onClick={() => handleServiceRequest('ASSISTANCE_REQUEST', 'Customer needs assistance.')} disabled={isSendingServiceRequest || !user?.uid}><HandHelping className="mr-3 h-5 w-5"/>Call Waiter</Button>
                           <Button className="w-full justify-start" variant="outline" size="lg" onClick={() => handleServiceRequest('BILL_REQUEST', 'Customer has requested the bill.')} disabled={isSendingServiceRequest || !user?.uid}><FileText className="mr-3 h-5 w-5"/>Request Bill</Button>
                           <Button className="w-full justify-start" variant="outline" size="lg" onClick={() => handleServiceRequest('WATER_REQUEST', 'Customer needs water.')} disabled={isSendingServiceRequest || !user?.uid}><GlassWater className="mr-3 h-5 w-5"/>Request Water</Button>
                           <Button className="w-full justify-start" variant="outline" size="lg" onClick={() => handleServiceRequest('TISSUE_REQUEST', 'Customer needs tissues/napkins.')} disabled={isSendingServiceRequest || !user?.uid}><Sparkles className="mr-3 h-5 w-5"/>Request Tissues</Button>
                        </div>
                    </SheetContent>
                </Sheet>
                <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
                    <SheetTrigger asChild>
                        <Button className="rounded-full h-16 w-16 shadow-lg relative">
                            <ShoppingCart className="h-8 w-8" />
                            {itemCount > 0 && <span className="absolute -top-1 -right-1 bg-destructive text-destructive-foreground text-xs font-bold rounded-full h-6 w-6 flex items-center justify-center">{itemCount}</span>}
                        </Button>
                    </SheetTrigger>
                    <SheetContent className="flex flex-col w-full sm:max-w-md">
                        <SheetHeader>
                            <SheetTitle>{isCheckout ? 'Confirm Order' : 'Your Cart'}</SheetTitle>
                        </SheetHeader>
                        <div className="flex-1 overflow-y-auto">
                           {!isCheckout ? (
                                <ScrollArea className="h-full pr-4">
                                {cart.length > 0 ? (
                                    <div className="space-y-4 py-4">
                                        {cart.map(item => (
                                            <div key={item.id} className="flex gap-4 items-center">
                                                <div className="relative h-16 w-16 shrink-0 rounded-md overflow-hidden bg-muted">
                                                    <Image 
                                                        src={item.imageUrl || "https://placehold.co/64x64.png"} 
                                                        alt={item.name} 
                                                        fill 
                                                        className="object-cover" 
                                                        data-ai-hint="food item" 
                                                        unoptimized={true} 
                                                    />
                                                </div>
                                                <div className="flex-1">
                                                    <p className="font-semibold text-sm line-clamp-1">{item.name}</p>
                                                    <p className="text-xs text-muted-foreground">₹{item.effectivePrice.toFixed(2)}</p>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => updateQuantity(item.id, item.quantity - 1)}><CircleMinus className="h-3 w-3" /></Button>
                                                    <span className="w-4 text-center text-sm font-bold">{item.quantity}</span>
                                                    <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => updateQuantity(item.id, item.quantity + 1)}><CirclePlus className="h-3 w-3" /></Button>
                                                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => removeFromCart(item.id)}><Trash2 className="h-3 w-3" /></Button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="flex flex-col items-center justify-center py-20 text-center">
                                        <ShoppingCart className="h-12 w-12 text-muted-foreground/30 mb-4" />
                                        <p className="text-muted-foreground">Your cart is empty.</p>
                                    </div>
                                )}
                                </ScrollArea>
                           ) : (
                                <ScrollArea className="h-full pr-4">
                                    <div className="space-y-6 py-4">
                                        <div className="space-y-2">
                                            <Label htmlFor="customerName">Your Name *</Label>
                                            <Input id="customerName" value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Full Name" />
                                        </div>
                                         <div className="space-y-2">
                                            <Label htmlFor="phoneNumber">Phone Number (Optional)</Label>
                                            <Input id="phoneNumber" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} placeholder="Mobile Number" />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="specialInstructions">Special Instructions</Label>
                                            <Textarea id="specialInstructions" value={specialInstructions} onChange={(e) => setSpecialInstructions(e.target.value)} placeholder="Any preferences or allergies?" className="h-20" />
                                        </div>
                                        <div className="space-y-3">
                                            <Label>Payment Method</Label>
                                            <RadioGroup value={paymentMethod} onValueChange={(val) => setPaymentMethod(val as any)} className="grid grid-cols-2 gap-4">
                                                <div>
                                                    <RadioGroupItem value="CashOnDelivery" id="cash" className="peer sr-only" />
                                                    <Label htmlFor="cash" className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary transition-all">
                                                        <IndianRupee className="mb-3 h-6 w-6" /> 
                                                        <span className="text-xs font-semibold">Pay After Meal</span>
                                                    </Label>
                                                </div>
                                                <div>
                                                    <RadioGroupItem value="UPI" id="upi" className="peer sr-only" />
                                                    <Label htmlFor="upi" className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary transition-all">
                                                        <MessageSquare className="mb-3 h-6 w-6" /> 
                                                        <span className="text-xs font-semibold">UPI / QR Code</span>
                                                    </Label>
                                                </div>
                                            </RadioGroup>
                                        </div>

                                        {paymentMethod === 'UPI' && (
                                            <div className="mt-4 p-4 rounded-xl border border-primary/20 bg-primary/5 space-y-4 animate-in fade-in slide-in-from-top-2">
                                                <h4 className="text-sm font-bold text-center text-primary">Scan & Pay to Restaurant</h4>
                                                
                                                {paymentSettings?.paymentQRCodeUrl ? (
                                                    <div className="flex flex-col items-center gap-2">
                                                        <div className="relative h-48 w-48 rounded-lg overflow-hidden border-4 border-white shadow-md bg-white">
                                                            <Image 
                                                                src={paymentSettings.paymentQRCodeUrl} 
                                                                alt="Payment QR" 
                                                                fill 
                                                                className="object-contain" 
                                                                unoptimized={true}
                                                            />
                                                        </div>
                                                        <p className="text-[10px] text-muted-foreground text-center italic">Scan using PhonePe, GPay, or any UPI app</p>
                                                    </div>
                                                ) : (
                                                    <div className="text-center py-4 bg-muted/50 rounded-lg border border-dashed border-muted-foreground/30">
                                                        <p className="text-xs text-muted-foreground">QR code not uploaded by restaurant</p>
                                                    </div>
                                                )}

                                                {paymentSettings?.upiId ? (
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
                                                ) : (
                                                    <div className="text-center py-2">
                                                        <p className="text-xs text-destructive">UPI ID not set</p>
                                                    </div>
                                                )}
                                                <div className="pt-2 border-t border-primary/10">
                                                    <p className="text-[10px] text-center text-muted-foreground">
                                                        Please complete the payment of <strong>₹{getTotalAmount().toFixed(2)}</strong> and then click "Confirm & Order".
                                                    </p>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </ScrollArea>
                           )}
                        </div>
                        {cart.length > 0 && (
                            <SheetFooter className="border-t pt-4">
                                <div className="w-full">
                                    <div className="flex justify-between items-center mb-4">
                                        <span className="text-lg font-semibold">Total Amount:</span>
                                        <span className="text-xl font-bold text-primary">₹{getTotalAmount().toFixed(2)}</span>
                                    </div>
                                    {isCheckout ? (
                                        <div className="flex gap-2">
                                            <Button variant="outline" className="w-full" onClick={() => setIsCheckout(false)} disabled={isPlacingOrder}>Back</Button>
                                            <Button className="w-full" onClick={handlePlaceOrder} disabled={isPlacingOrder}>
                                                {isPlacingOrder ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                                                {isPlacingOrder ? "Placing..." : "Confirm & Order"}
                                            </Button>
                                        </div>
                                    ) : (
                                        <Button className="w-full" size="lg" onClick={() => setIsCheckout(true)}>Proceed to Checkout</Button>
                                    )}
                                </div>
                            </SheetFooter>
                        )}
                    </SheetContent>
                </Sheet>
                 {lastPlacedOrderId && <CustomerOrderTrackerDialog orderId={lastPlacedOrderId} restaurantId={restaurantId} paymentSettings={paymentSettings} />}
            </div>
        </>
    );
}
