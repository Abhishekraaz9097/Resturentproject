
"use client";

import React, { useEffect, useState, useRef, useCallback, useMemo } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { onChatMessagesUpdate, sendChatMessage, updateOrderStatus } from "@/lib/firebase/firestore";
import type { Order, OrderStatus, PaymentMethod, PaymentStatus, Restaurant as RestaurantType, ChatMessage } from "@/types";
import { Utensils, ShoppingBag, Clock, ListOrdered, ChefHat, Loader2, XCircle, MessageCircle, CreditCard, IndianRupee, QrCode as QRCodeIcon, AlertTriangle, MessageSquare as ChatIcon, BellRing, HelpCircle, Hand, Receipt, Sparkles, GlassWater, Send, User as UserIcon, ConciergeBell, Building, Timer } from "lucide-react";
import { format, formatDistanceToNowStrict, differenceInMinutes, addMinutes } from "date-fns";
import { useToast } from "@/components/ui/use-toast";
import { cn } from "@/lib/utils";
import { Progress } from "@/components/ui/progress";
import { Timestamp } from "firebase/firestore";

const SERVICE_ALERT_VISIBILITY_DURATION = 10 * 60 * 1000; // 10 minutes

// Memoized Order Card Component
const MemoizedOrderCard = React.memo(({ order, currentTime, isSuperAdmin, activeRestaurantsDetails, handleUpdateStatus, onSelectChatForOrder }: { order: Order; currentTime: Date; isSuperAdmin: boolean; activeRestaurantsDetails: Map<string, RestaurantType>; handleUpdateStatus: (order: Order, newStatus: OrderStatus) => void; onSelectChatForOrder: (order: Order) => void; }) => {
    if (!order) return null;
    
    let tableNumbersDisplay = 'N/A';
    if (Array.isArray(order.tableNumbers) && order.tableNumbers.length > 0) {
      tableNumbersDisplay = order.tableNumbers.join(', ');
    } else if (typeof order.tableNumbers === 'string' && order.tableNumbers) {
      tableNumbersDisplay = order.tableNumbers;
    }

    const isPaymentMethodOnline = order.paymentMethod === "UPI" || order.paymentMethod === "Barcode" || order.paymentMethod === "Card";
    const isPaymentPending = order.paymentStatus === "pending";
    const disablePrepareButton = order.status === 'pending' && isPaymentMethodOnline && isPaymentPending;

    const restaurantNameForDisplay = isSuperAdmin ? (activeRestaurantsDetails.get(order.restaurantId)?.name || `Restaurant ${order.restaurantId.substring(0, 6)}...`) : '';

    // SAFE TIMESTAMP HANDLING
    const orderTimestamp = (order.timestamp?.toDate?.() ) || new Date();
    const ageInMinutes = differenceInMinutes(currentTime, orderTimestamp);
    
    let ageBadgeClass = "bg-green-100 text-green-800 border-green-200 dark:bg-green-900/30 dark:text-green-300 dark:border-green-700/50";
    if (ageInMinutes > 15 && ageInMinutes <= 25) ageBadgeClass = "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-700/50";
    else if (ageInMinutes > 25) ageBadgeClass = "bg-red-100 text-red-800 border-red-200 dark:bg-red-900/30 dark:text-red-300 dark:border-red-700/50";
    
    const getPaymentMethodIcon = (method?: PaymentMethod) => {
        switch (method) {
            case "UPI": return <QRCodeIcon className="h-3 w-3 inline mr-1 text-muted-foreground" />;
            case "Card": return <CreditCard className="h-3 w-3 inline mr-1 text-muted-foreground" />;
            case "Barcode": return <QRCodeIcon className="h-3 w-3 inline mr-1 text-muted-foreground" />;
            case "CashOnDelivery": return <IndianRupee className="h-3 w-3 inline mr-1 text-muted-foreground" />;
            default: return null;
        }
    };

    const getPaymentStatusBadgeVariant = (status?: PaymentStatus) => {
        switch (status) {
            case "pending": return "secondary";
            case "completed": return "default";
            case "failed": return "destructive";
            default: return "outline";
        }
    };

    return (
      <Card className="bg-background/70 border-border shadow-md hover:shadow-lg transition-shadow">
        <CardHeader className="pb-3 pt-4 px-4">
          <div className="flex justify-between items-start">
            <div>
              <CardTitle className="text-lg text-primary">{restaurantNameForDisplay ? `${restaurantNameForDisplay} - ` : ''}Table(s): {tableNumbersDisplay}</CardTitle>
              <CardDescription className="text-xs text-muted-foreground flex items-center gap-1"><Clock className="h-3 w-3" />{order.timestamp?.toDate ? format(order.timestamp.toDate(), "PPpp") : "Processing..."}</CardDescription>
            </div>
            <div className="flex flex-col items-end gap-1.5">
                <Badge variant={order.status === 'pending' ? 'secondary' : 'default'} className="capitalize">{order.status}</Badge>
                 <Badge variant="outline" className={cn("text-xs font-normal", ageBadgeClass)}><Timer className="h-3 w-3 mr-1" />{formatDistanceToNowStrict(orderTimestamp, { addSuffix: true })}</Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent className="px-4 pb-4">
          <div className="mb-3"><h4 className="text-sm font-medium text-foreground mb-1 flex items-center gap-1.5"><ListOrdered className="h-4 w-4 text-muted-foreground" /> Items:</h4><ScrollArea className="max-h-24"><ul className="list-disc list-inside pl-1 space-y-0.5 text-sm text-muted-foreground">{order.items.map((item, idx) => (<li key={`${item.id}-${idx}`}>{item.name}{item.selectedVariant && ` (${item.selectedVariant.name})`}{item.selectedAddOns && item.selectedAddOns.length > 0 && ` (w/ ${item.selectedAddOns.map(a => a.name).join(', ')})`} (x{item.quantity})</li>))}</ul></ScrollArea></div>
           {order.specialInstructions && (<div className="mb-3 p-2.5 bg-accent/30 rounded-md border border-accent"><h4 className="text-xs font-semibold text-foreground mb-1 flex items-center gap-1.5"><MessageCircle className="h-3.5 w-3.5 text-muted-foreground" /> Special Instructions:</h4><p className="text-xs text-muted-foreground whitespace-pre-wrap">{order.specialInstructions}</p></div>)}
          {order.paymentMethod && (<div className="mb-3 p-2.5 bg-secondary/30 rounded-md border border-secondary"><h4 className="text-xs font-semibold text-foreground mb-1 flex items-center gap-1.5">Payment:</h4><div className="text-xs text-muted-foreground flex items-center gap-1">{getPaymentMethodIcon(order.paymentMethod)} {order.paymentMethod}<Badge variant={getPaymentStatusBadgeVariant(order.paymentStatus)} className="ml-1 text-xs capitalize">{order.paymentStatus || "Pending"}</Badge></div></div>)}
          {disablePrepareButton && (<div className="mb-3 p-2.5 bg-amber-500/10 rounded-md border border-amber-500/50 text-amber-700 dark:text-amber-400 text-xs flex items-center gap-2"><AlertTriangle className="h-4 w-4" /><span>{"Awaiting payment confirmation. Mark as 'Paid' in Order Management to proceed."}</span></div>)}
          <div className="text-right font-semibold text-foreground mb-3">Total: ₹{order.totalAmount.toFixed(2)}</div>
          <div className="flex flex-col sm:flex-row gap-2">
            {order.status === 'pending' && (<Button onClick={() => handleUpdateStatus(order, "preparing")} className="w-full" size="sm" disabled={disablePrepareButton} title={disablePrepareButton ? "Payment verification needed. Mark as 'Paid' in Order Management." : "Mark order as preparing"}><ChefHat className="mr-2 h-4 w-4" />Mark as Preparing</Button>)}
            {order.status === 'preparing' && (<><Button onClick={() => handleUpdateStatus(order, "served")} className="w-full" variant="outline" size="sm"><Utensils className="mr-2 h-4 w-4" />Mark as Served</Button><Button onClick={() => handleUpdateStatus(order, "cancelled")} variant="destructive" className="w-full" size="sm"><XCircle className="mr-2 h-4 w-4" />Cancel Order</Button></>)}
            <Button variant="outline" size="sm" onClick={() => onSelectChatForOrder(order)} className="w-full"><ChatIcon className="mr-2 h-4 w-4" /> Chat</Button>
          </div>
        </CardContent>
      </Card>
    );
});
MemoizedOrderCard.displayName = 'MemoizedOrderCard';


interface KitchenQueueProps {
    preparingOrders: Order[];
    currentTime: Date;
    isSuperAdmin: boolean;
    activeRestaurantsDetails: Map<string, RestaurantType>;
}
const KitchenQueue = React.memo(function KitchenQueue({ preparingOrders, currentTime, isSuperAdmin, activeRestaurantsDetails }: KitchenQueueProps) {
  const kitchenLoadMinutes = useMemo(() => {
    if (preparingOrders.length === 0) return 0;
    let totalPrepTimeMillis = 0, totalItems = 0;
    preparingOrders.forEach(order => { order.items.forEach(item => { const prepTime = item.prepTimeMinutes || 10; totalPrepTimeMillis += prepTime * item.quantity * 60000; totalItems += item.quantity; }); });
    if (totalItems === 0) return 0;
    return totalPrepTimeMillis / totalItems / 60000;
  }, [preparingOrders]);

  return (
    <>
      <Card className="md:col-span-3 shadow-lg border-border"><CardHeader><div className="flex items-center gap-3"><Timer className="h-6 w-6 text-primary"/><div><CardTitle className="text-xl">Kitchen Load &amp; Wait Time</CardTitle><CardDescription>Estimated wait for new orders based on items currently being prepared.</CardDescription></div></div></CardHeader><CardContent className="text-center"><p className="text-4xl font-bold text-primary">{Math.ceil(kitchenLoadMinutes)}</p><p className="text-sm text-muted-foreground">minutes estimated wait</p></CardContent></Card>
      <Card className="md:col-span-3 shadow-lg border-border"><CardHeader><div className="flex items-center gap-3"><ChefHat className="h-6 w-6 text-primary" /><CardTitle className="text-xl">Live Kitchen Queue</CardTitle></div><CardDescription>Orders currently being prepared by the kitchen.</CardDescription></CardHeader><CardContent>{preparingOrders.length === 0 ? (<div className="text-center py-8 text-muted-foreground"><p>The kitchen is all clear!</p><p className="text-sm">{"Mark a 'pending' order as 'preparing' to see it here."}</p></div>) : (<ScrollArea className="max-h-[500px] pr-3"><div className="space-y-4">{preparingOrders.sort((a,b) => (a.timestamp?.toMillis?.() || 0) - (b.timestamp?.toMillis?.() || 0)).map(order => { 
        const estimatedReady = order.estimatedReadyAt?.toDate?.(); 
        const orderTimestamp = order.timestamp?.toDate?.() || new Date(); 
        let progress = 0; 
        let timeLeft = "Estimating..."; 
        if (estimatedReady && orderTimestamp) { 
          const totalDuration = estimatedReady.getTime() - orderTimestamp.getTime(); 
          const timeElapsed = currentTime.getTime() - orderTimestamp.getTime(); 
          progress = totalDuration > 0 ? Math.min(100, (timeElapsed / totalDuration) * 100) : 100; 
          if (progress < 100) timeLeft = formatDistanceToNowStrict(estimatedReady, { addSuffix: true }); 
          else timeLeft = "Ready!"; 
        } 
        const ageInMinutes = differenceInMinutes(currentTime, orderTimestamp); 
        let ageBadgeClass = "bg-green-100 text-green-800 border-green-200 dark:bg-green-900/30 dark:text-green-300 dark:border-green-700/50"; 
        if (ageInMinutes > 15 && ageInMinutes <= 25) ageBadgeClass = "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-700/50"; 
        else if (ageInMinutes > 25) ageBadgeClass = "bg-red-100 text-red-800 border-red-200 dark:bg-red-900/30 dark:text-red-300 dark:border-red-700/50"; 
        const restaurantNameForDisplay = isSuperAdmin ? (activeRestaurantsDetails.get(order.restaurantId)?.name || `R: ${order.restaurantId.substring(0,6)}...`) + " - " : ""; 
        return (<div key={order.id} className="p-3 border rounded-lg bg-background shadow-sm"><div className="flex justify-between items-center mb-2"><p className="font-semibold text-primary">{restaurantNameForDisplay}Table(s): {Array.isArray(order.tableNumbers) ? order.tableNumbers.join(', ') : order.tableNumbers}</p><div className="flex items-center gap-2"><Badge variant="outline" className={cn("text-xs font-normal", ageBadgeClass)}><Timer className="h-3 w-3 mr-1" />{formatDistanceToNowStrict(orderTimestamp, { addSuffix: true })}</Badge><p className="text-sm font-medium">{progress < 100 ? (<span className="text-amber-600">{timeLeft}</span>) : (<span className="text-green-600">{timeLeft}</span>)}</p></div></div><Progress value={progress} className="h-2" /><div className="mt-2 text-xs text-muted-foreground"><ul className="list-disc list-inside">{order.items.map(item => (<li key={item.id}>{item.name} (x{item.quantity})</li>))}</ul></div></div>);})}</div></ScrollArea>)}</CardContent></Card>
    </>
  );
});
KitchenQueue.displayName = 'KitchenQueue';

interface ServiceAlert {
  id: string;
  tableNumber: string;
  restaurantId: string;
  requestType: string;
  detail: string;
  receivedAt: number;
  messageId: string;
}

export function LiveOrdersAndAlerts({
    user, orders, isLoadingOrders, ordersError, serviceAlerts, setServiceAlerts, currentTime,
    selectedChatContext, setSelectedChatContext,
    chatMessageInput, setChatMessageInput,
    activeRestaurantsDetails, selectedRestaurantIdForDashboard, allRestaurants
}: any) {
    const { toast } = useToast();
    const messagesEndRefDashboard = useRef<HTMLDivElement>(null);
    const [dashboardChatMessages, setDashboardChatMessages] = useState<ChatMessage[]>([]);
    const [isChatLoading, setIsChatLoading] = useState(false);
    const [isSendingChatMessage, setIsSendingChatMessage] = useState(false);
    const chatSubscriptionUnsubscribeRef = useRef<(() => void) | null>(null);

    const activeChatListenersRef = useRef<Map<string, () => void>>(new Map());
    const lastMessageTimestampsRef = useRef<Map<string, number>>(new Map());
    const processedServiceAlertMessageIdsRef = useRef<Set<string>>(new Set());

    // Effect for cleaning up old service alerts
    useEffect(() => {
        const alertCleanupTimer = setInterval(() => {
            const now = Date.now();
            setServiceAlerts((prevAlerts: ServiceAlert[]) => prevAlerts.filter(alert => (now - alert.receivedAt) < SERVICE_ALERT_VISIBILITY_DURATION));
        }, 60 * 1000); 
        return () => clearInterval(alertCleanupTimer);
    }, [setServiceAlerts]);

    // OPTIMIZATION: This key is a stable representation of the tables needing listeners.
    // The effect will only re-run if this key changes, not on every `orders` array update.
    const requiredListenersKey = useMemo(() => {
        if (!orders || orders.length === 0) return '';
        const keys = new Set<string>();
        orders.forEach((order: Order) => {
            if (order.restaurantId && Array.isArray(order.tableNumbers)) {
                order.tableNumbers.forEach(tn => {
                    if (tn) keys.add(`${order.restaurantId}_${tn}`);
                });
            }
        });
        return Array.from(keys).sort().join(',');
    }, [orders]);

    // Effect for managing chat subscriptions based on incoming orders
    useEffect(() => {
        const requiredListenerKeys = new Set(requiredListenersKey ? requiredListenersKey.split(',') : []);
        
        // Unsubscribe from listeners that are no longer needed
        activeChatListenersRef.current.forEach((unsubscribeFn, key) => {
          if (!requiredListenerKeys.has(key)) {
            unsubscribeFn();
            activeChatListenersRef.current.delete(key);
          }
        });

        // Subscribe to new listeners
        requiredListenerKeys.forEach(key => {
          if (!activeChatListenersRef.current.has(key)) {
            const [resId, tableNum] = key.split('_');
            const unsubscribeChat = onChatMessagesUpdate(resId, tableNum, (messages: ChatMessage[]) => {
              if (messages.length === 0) return;
              const latestMessage = messages[messages.length - 1];
              if (!latestMessage?.timestamp) return;

              const latestMessageTs = latestMessage.timestamp?.toMillis?.() || 0;
              const lastSeenTs = lastMessageTimestampsRef.current.get(key) || 0;

              if (latestMessage.senderType === 'customer' && latestMessageTs > lastSeenTs) {
                lastMessageTimestampsRef.current.set(key, latestMessageTs);
                if (processedServiceAlertMessageIdsRef.current.has(latestMessage.id)) return;
                
                let serviceRequestType = "", detail = "";
                if (latestMessage.text.startsWith("[ASSISTANCE_REQUEST]")) { serviceRequestType = "Waiter Called"; detail = "Assistance"; }
                else if (latestMessage.text.startsWith("[BILL_REQUEST]")) { serviceRequestType = "Bill Requested"; detail = "Bill"; }
                else if (latestMessage.text.startsWith("[TISSUE_REQUEST]")) { serviceRequestType = "Tissue Requested"; detail = "Tissues";}
                else if (latestMessage.text.startsWith("[WATER_REQUEST]")) { serviceRequestType = "Water Requested"; detail = "Water"; }

                if (serviceRequestType) {
                  const newAlert: ServiceAlert = { id: (Date.now() + Math.random()).toString(), messageId: latestMessage.id, restaurantId: resId, tableNumber: `Table ${tableNum}`, requestType: serviceRequestType, detail: detail, receivedAt: Date.now() };
                  setServiceAlerts((prevAlerts: ServiceAlert[]) => [newAlert, ...prevAlerts].sort((a,b) => b.receivedAt - a.receivedAt));
                  processedServiceAlertMessageIdsRef.current.add(latestMessage.id);
                }
              }
            });
            activeChatListenersRef.current.set(key, unsubscribeChat);
          }
        });
        
        return () => {
             activeChatListenersRef.current.forEach(unsubscribe => unsubscribe());
             activeChatListenersRef.current.clear();
        }
    }, [requiredListenersKey, setServiceAlerts]);

    // Effect for handling chat subscription when a specific chat context is selected
    useEffect(() => {
        if (chatSubscriptionUnsubscribeRef.current) chatSubscriptionUnsubscribeRef.current();
        if (selectedChatContext) {
            setIsChatLoading(true);
            chatSubscriptionUnsubscribeRef.current = onChatMessagesUpdate(selectedChatContext.restaurantId, selectedChatContext.primaryTableNumber, (messages) => {
                setDashboardChatMessages(messages);
                setIsChatLoading(false);
            }, () => {
                toast({ variant: "destructive", title: "Chat Error", description: "Could not load messages." });
                setIsChatLoading(false);
            });
        } else {
            setDashboardChatMessages([]);
        }
        return () => { if (chatSubscriptionUnsubscribeRef.current) chatSubscriptionUnsubscribeRef.current(); };
    }, [selectedChatContext, toast]);
    
    useEffect(() => {
        messagesEndRefDashboard.current?.scrollIntoView({ behavior: "smooth" });
    }, [dashboardChatMessages]);
    
    const handleUpdateStatus = useCallback(async (order: Order, newStatus: OrderStatus) => {
        try {
          let estimatedReadyAt: Timestamp | undefined = undefined;
          if (newStatus === 'preparing') {
            const totalPrepTime = order.items.reduce((total, item) => total + (item.prepTimeMinutes || 10) * item.quantity, 0);
            estimatedReadyAt = Timestamp.fromDate(addMinutes(new Date(), totalPrepTime));
          }
          await updateOrderStatus(order.id, newStatus, estimatedReadyAt);
          toast({ title: "Order Updated", description: `Order marked as ${newStatus}.` });
        } catch (error) {
          toast({ title: "Error", description: `Failed to update order status.`, variant: "destructive" });
        }
    }, [toast]);
    
    const handleSelectChatForOrder = useCallback((order: Order) => {
        if (!order.restaurantId) { toast({ title: "Error", description: "Order is missing restaurant ID, cannot open chat.", variant: "destructive" }); return; }
        let tableDisplay = Array.isArray(order.tableNumbers) ? order.tableNumbers.join(', ') : String(order.tableNumbers);
        const primaryTableNumber = Array.isArray(order.tableNumbers) ? order.tableNumbers[0] : String(order.tableNumbers);

        if (user?.role === 'superadmin' && order.restaurantId) {
            const restaurantName = allRestaurants.find((r:any) => r.id === order.restaurantId)?.name || `Restaurant ${order.restaurantId.substring(0,6)}...`;
            tableDisplay = `${restaurantName} - Table(s) ${tableDisplay}`;
        } else {
            tableDisplay = `Table(s) ${tableDisplay}`;
        }

        setSelectedChatContext({ orderId: order.id, restaurantId: order.restaurantId, tableDisplay: tableDisplay, primaryTableNumber: primaryTableNumber });
        setDashboardChatMessages([]);
        setChatMessageInput("");
    }, [user?.role, toast, allRestaurants, setSelectedChatContext]);
    
    const handleSendDashboardChatMessage = useCallback(async () => {
        if (!chatMessageInput.trim() || !selectedChatContext || !user?.uid) return;
        setIsSendingChatMessage(true);
        try {
            await sendChatMessage(selectedChatContext.restaurantId, selectedChatContext.primaryTableNumber, chatMessageInput.trim(), "staff", user.displayName || "Staff", user.uid);
            setChatMessageInput("");
        } catch (error) {
            toast({ variant: "destructive", title: "Send Error", description: "Could not send message." });
        } finally {
            setIsSendingChatMessage(false);
        }
    }, [chatMessageInput, selectedChatContext, user, toast]);

    const getMessageTimestamp = (message: ChatMessage) => {
        if (message.timestamp?.toDate) { try { return format(message.timestamp.toDate(), "p"); } catch (err) { return "sending..."; } } return "";
    };

    const pendingOrders = useMemo(() => orders.filter((o: Order) => o.status === 'pending'), [orders]);
    const preparingOrders = useMemo(() => orders.filter((o: Order) => o.status === 'preparing'), [orders]);

    return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <section className="md:col-span-3 grid grid-cols-1 md:grid-cols-3 gap-8">
                {user?.role === 'superadmin' && !selectedRestaurantIdForDashboard ? (<Card className="md:col-span-3 shadow-lg border-border"><CardHeader><CardTitle className="flex items-center gap-3"><ChefHat className="h-6 w-6 text-primary"/>Live Kitchen View</CardTitle><CardDescription>Kitchen details are shown for a specific restaurant.</CardDescription></CardHeader><CardContent className="text-center py-8 text-muted-foreground"><Building className="h-12 w-12 mx-auto mb-3 opacity-50"/><p>Please select a restaurant from the dropdown above to view its live kitchen queue.</p></CardContent></Card>) : (<KitchenQueue preparingOrders={preparingOrders} currentTime={currentTime} isSuperAdmin={user?.role === 'superadmin'} activeRestaurantsDetails={activeRestaurantsDetails} />)}
            </section>
            <section className="md:col-span-3">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    <div className="lg:col-span-2">
                        <Card className="flex flex-col flex-1 min-w-0 shadow-lg h-full border border-border rounded-lg"><CardHeader className="border-b border-border/70"><CardTitle className="flex items-center gap-2 text-xl"><ShoppingBag className="h-6 w-6 text-primary" />Incoming Orders</CardTitle><CardDescription>{user?.role === 'superadmin' ? "Live pending orders for all selected restaurants." : "View 'pending' orders for your restaurant."}</CardDescription></CardHeader><CardContent className="flex flex-col flex-1 overflow-hidden p-0"><div className="flex-1 p-4 overflow-y-auto">{ordersError ? (<div className="flex flex-col items-center justify-center h-full py-8 text-center text-destructive"><AlertTriangle className="h-10 w-10 mb-3" /><p className="font-semibold">Error Loading Live Data</p><p className="text-sm">{ordersError}</p><p className="text-xs mt-1">This might be due to Firestore permissions or network issues.</p></div>) : isLoadingOrders ? (<div className="flex items-center justify-center h-full py-8"><Loader2 className="h-8 w-8 animate-spin text-primary" /><p className="ml-2 text-muted-foreground">Loading orders...</p></div>) : pendingOrders.length === 0 ? (<div className="flex items-center justify-center h-full py-8"><p className="text-muted-foreground text-center">No pending orders at the moment.</p></div>) : (<div className="space-y-4">{pendingOrders.map((order: Order) => (<MemoizedOrderCard key={order.id} order={order} currentTime={currentTime} isSuperAdmin={user?.role === 'superadmin'} activeRestaurantsDetails={activeRestaurantsDetails} handleUpdateStatus={handleUpdateStatus} onSelectChatForOrder={handleSelectChatForOrder} />))}</div>)}</div></CardContent></Card>
                    </div>
                    <div className="lg:col-span-1">
                        {selectedChatContext ? (
                            <Card className="flex flex-col shadow-lg h-[calc(100vh-280px)] min-h-[500px] border-border"><CardHeader className="border-b p-3"><div className="flex justify-between items-center"><CardTitle className="text-lg text-primary flex items-center gap-2"><ChatIcon className="h-5 w-5" />Chat: {selectedChatContext.tableDisplay}</CardTitle><Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setSelectedChatContext(null)}><XCircle className="h-5 w-5 text-muted-foreground" /></Button></div><CardDescription className="text-xs">Order ID: {selectedChatContext.orderId.substring(0,6)}...</CardDescription></CardHeader><CardContent className="flex-1 overflow-hidden p-0"><ScrollArea className="h-full p-3">{isChatLoading ? (<div className="flex items-center justify-center h-full"><Loader2 className="h-6 w-6 animate-spin text-primary" /><p className="ml-2 text-sm text-muted-foreground">Loading messages...</p></div>) : dashboardChatMessages.length === 0 ? (<p className="text-sm text-muted-foreground text-center py-4">No messages for this chat yet.</p>) : (<div className="space-y-3">{dashboardChatMessages.map((msg: ChatMessage) => (<div key={msg.id} className={cn("flex flex-col max-w-[85%] p-2 rounded-md shadow-sm text-xs", msg.senderType === "staff" ? "bg-primary/10 self-end items-end" : "bg-muted self-start items-start")}><div className={cn("flex items-center gap-1 mb-0.5 text-xxs font-medium", msg.senderType === 'staff' ? 'flex-row-reverse text-primary' : 'text-foreground')}>{msg.senderType === 'staff' ? <ConciergeBell className="h-3 w-3"/> : <UserIcon className="h-3 w-3"/> }<span>{msg.senderName || (msg.senderType === 'customer' ? 'Customer' : 'Staff')}</span></div><p className={cn("break-words", msg.senderType === 'staff' ? 'text-right text-primary-foreground/90' : 'text-left text-foreground/90')}>{msg.text}</p><span className={cn("text-xxs mt-0.5", msg.senderType === 'staff' ? 'text-primary-foreground/70' : 'text-muted-foreground/80')}>{getMessageTimestamp(msg)}</span></div>))}<div ref={messagesEndRefDashboard} /></div>)}</ScrollArea></CardContent><div className="p-3 border-t bg-background"><form onSubmit={(e) => { e.preventDefault(); handleSendDashboardChatMessage(); }} className="flex w-full items-center gap-2"><Input type="text" placeholder="Type your reply..." value={chatMessageInput} onChange={(e) => setChatMessageInput(e.target.value)} className="flex-1 h-9 text-sm" disabled={isSendingChatMessage || isChatLoading || !selectedChatContext.restaurantId} /><Button type="submit" size="sm" className="h-9" disabled={isSendingChatMessage || isChatLoading || !chatMessageInput.trim() || !selectedChatContext.restaurantId}>{isSendingChatMessage ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}<span className="sr-only">Send</span></Button></form></div></Card>
                        ) : (
                            <Card className="flex flex-col flex-1 min-w-0 shadow-lg h-full mt-8 md:mt-0 border border-border rounded-lg"><CardHeader className="border-b border-border/70"><CardTitle className="flex items-center gap-2 text-xl"><BellRing className="h-6 w-6 text-amber-500" />Recent Service Alerts</CardTitle><CardDescription>{user?.role === 'superadmin' && !selectedRestaurantIdForDashboard ? "Visual service alerts are restaurant-specific. Select a restaurant to view its alerts." : "Quick requests from customers."}{ordersError && user?.role !== 'superadmin' && <span className="text-xs text-destructive block mt-1">Service alerts might be unavailable due to data loading issues.</span>}</CardDescription></CardHeader><CardContent className="flex flex-col flex-1 overflow-hidden p-4"><div className="flex-1 overflow-y-auto">{user?.role === 'superadmin' && !selectedRestaurantIdForDashboard ? (<div className="flex items-center justify-center h-full py-8"><p className="text-muted-foreground text-center px-4">Select a specific restaurant to view its live service alerts.</p></div>) : serviceAlerts.length === 0 ? (<div className="flex items-center justify-center h-full py-8"><p className="text-muted-foreground text-center">No recent service alerts.</p></div>) : (<div className="space-y-3">{serviceAlerts.map((alert: ServiceAlert) => { let IconComponent = HelpCircle; if (alert.requestType === "Waiter Called") IconComponent = Hand; else if (alert.requestType === "Bill Requested") IconComponent = Receipt; else if (alert.requestType === "Tissue Requested") IconComponent = Sparkles; else if (alert.requestType === "Water Requested") IconComponent = GlassWater; const alertRestaurantName = activeRestaurantsDetails.get(alert.restaurantId)?.name; const displayTable = user?.role === 'superadmin' && alertRestaurantName ? `${alertRestaurantName} - ${alert.tableNumber}` : alert.tableNumber; return (<div key={alert.id} className="p-3 rounded-md border bg-amber-500/10 border-amber-500/30 shadow-sm hover:shadow-md transition-shadow"><div className="flex items-center gap-2 mb-1"><IconComponent className="h-5 w-5 text-amber-600 shrink-0" /><span className="font-semibold text-amber-700 text-sm">{displayTable}: {alert.requestType}</span></div>{alert.detail && <p className="text-sm text-amber-600 ml-7">{alert.detail}</p>}<p className="text-xs text-amber-500/80 mt-1.5 text-right">{format(alert.receivedAt, "p")}</p></div>); })}</div>)}</div></CardContent></Card>
                        )}
                    </div>
                </div>
            </section>
        </div>
    );
}
