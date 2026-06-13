"use client";

import * as React from "react";
import { onOrdersUpdate, updateOrderStatus, updateOrderPaymentStatus, clearChatForTable, getAllRestaurants } from "@/lib/firebase/firestore";
import type { Order, OrderStatus, PaymentMethod, PaymentStatus, Restaurant } from "@/types";
import { orderStatuses } from "@/types";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/use-toast";
import { format } from "date-fns";
import { ListOrdered, ChefHat, CheckCircle, XCircle, ShoppingBag, Loader2, MoreHorizontal, Utensils, CreditCard, IndianRupee, QrCode as QRCodeIcon, Building } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/components/providers";

type FilterStatus = OrderStatus | "all";

export default function OrderManagementPage() {
  const { user, loading: authLoading } = useAuth();
  const [orders, setOrders] = React.useState<Order[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [selectedStatus, setSelectedStatus] = React.useState<FilterStatus>("all");
  const { toast } = useToast();

  const [selectedDate] = React.useState(() => new Date());

  const [restaurants, setRestaurants] = React.useState<Restaurant[]>([]);
  const [isLoadingRestaurants, setIsLoadingRestaurants] = React.useState(false);
  const [selectedRestaurantIdForSuperAdmin, setSelectedRestaurantIdForSuperAdmin] = React.useState<string>("all");

  const activeRestaurantId = React.useMemo(() => {
    if (user?.role === 'superadmin') {
      return selectedRestaurantIdForSuperAdmin === "all" ? undefined : selectedRestaurantIdForSuperAdmin;
    }
    return user?.restaurantId;
  }, [user, selectedRestaurantIdForSuperAdmin]);


  React.useEffect(() => {
    if (user?.role === 'superadmin') {
      const fetchRestaurantsForSelector = async () => {
        setIsLoadingRestaurants(true);
        try {
          const fetched = await getAllRestaurants();
          setRestaurants(fetched);
        } catch (error) {
          console.error("Failed to fetch restaurants for superadmin selector:", error);
          toast({ variant: "destructive", title: "Error", description: "Could not load restaurants for selector."});
        } finally {
          setIsLoadingRestaurants(false);
        }
      };
      fetchRestaurantsForSelector();
    }
  }, [user, toast]);

  React.useEffect(() => {
    if (authLoading) {
      setIsLoading(true);
      return;
    }

    if (user?.role === 'restaurant_admin' && !activeRestaurantId) {
      setOrders([]);
      setIsLoading(false);
      return;
    }
    
    setIsLoading(true);
    const filterStatuses: OrderStatus[] | undefined = selectedStatus === "all" ? undefined : [selectedStatus];

    const unsubscribe = onOrdersUpdate(
      (fetchedOrders) => {
        setOrders(fetchedOrders);
        setIsLoading(false);
      },
      activeRestaurantId,
      filterStatuses,
      selectedDate,
      (error) => {
        console.error("[OrderManagementPage] Failed to fetch orders via listener:", error);
        toast({
            variant: "destructive",
            title: "Error Loading Orders",
            description: "Could not load real-time orders.",
        });
        setOrders([]);
        setIsLoading(false);
      }
    );

    return () => {
        unsubscribe();
    };
  }, [selectedStatus, activeRestaurantId, selectedDate, authLoading, user?.role, toast]);


  const handleUpdateOrderStatusAndClearChat = React.useCallback(async (order: Order, newStatus: OrderStatus) => {
    try {
      await updateOrderStatus(order.id, newStatus);
      toast({
        title: "Order Status Updated",
        description: `Order ${order.id.substring(0,6)}... marked as ${newStatus}.`,
      });
      
      if ((newStatus === "completed" || newStatus === "cancelled") && order.tableNumbers && order.tableNumbers.length > 0) {
        if (!order.restaurantId) return;
        
        for (const tableNum of order.tableNumbers) {
          try {
            await clearChatForTable(order.restaurantId, tableNum);
          } catch (chatClearError) {
            console.error(`[OrderManagementPage] Failed to clear chat:`, chatClearError);
          }
        }
      }
    } catch (error) {
      toast({
        title: "Error Updating Status",
        description: `Failed to update order status.`,
        variant: "destructive",
      });
    }
  }, [toast]);

  const handleUpdatePaymentStatus = React.useCallback(async (orderId: string, newPaymentStatus: PaymentStatus) => {
    try {
      await updateOrderPaymentStatus(orderId, newPaymentStatus);
      toast({
        title: "Payment Status Updated",
        description: `Order payment marked as ${newPaymentStatus}.`,
      });
    } catch (error) {
      toast({
        title: "Error Updating Payment",
        description: `Failed to update payment status.`,
        variant: "destructive",
      });
    }
  }, [toast]);


  const getStatusBadgeVariant = React.useCallback((status: OrderStatus) => {
    switch (status) {
      case "pending": return "secondary";
      case "preparing": return "default";
      case "served": return "default";
      case "completed": return "outline";
      case "cancelled": return "destructive";
      default: return "outline";
    }
  }, []);

  const getPaymentStatusBadgeVariant = React.useCallback((status?: PaymentStatus) => {
    switch (status) {
      case "pending": return "secondary";
      case "completed": return "default";
      case "failed": return "destructive";
      default: return "outline";
    }
  }, []);

  const getPaymentMethodIcon = React.useCallback((method?: PaymentMethod) => {
    switch (method) {
      case "UPI": return <QRCodeIcon className="h-3.5 w-3.5 inline mr-1 text-muted-foreground" />;
      case "Card": return <CreditCard className="h-3.5 w-3.5 inline mr-1 text-muted-foreground" />;
      case "Barcode": return <QRCodeIcon className="h-3.5 w-3.5 inline mr-1 text-muted-foreground" />;
      case "CashOnDelivery": return <IndianRupee className="h-3.5 w-3.5 inline mr-1 text-muted-foreground" />;
      default: return null;
    }
  }, []);


  const renderActionButtons = React.useCallback((order: Order) => {
    const actionItems: React.ReactNode[] = [];
    let addedSeparator = false;

    if (order.paymentMethod && (order.paymentMethod === "UPI" || order.paymentMethod === "Barcode" || order.paymentMethod === "Card")) {
      if (order.paymentStatus === "pending" || order.paymentStatus === "failed") {
        actionItems.push(
          <DropdownMenuItem key="markPaid" onClick={() => handleUpdatePaymentStatus(order.id, "completed")}>
            <CheckCircle className="mr-2 h-4 w-4 text-green-600" /> Mark Payment Completed
          </DropdownMenuItem>
        );
      }
    }

    if (order.status === "pending") {
      actionItems.push(
        <DropdownMenuItem
            key="preparing"
            onClick={() => handleUpdateOrderStatusAndClearChat(order, "preparing")}
        >
          <ChefHat className="mr-2 h-4 w-4" /> Mark as Preparing
        </DropdownMenuItem>
      );
    }
    if (order.status === "preparing") {
      actionItems.push(
        <DropdownMenuItem key="served" onClick={() => handleUpdateOrderStatusAndClearChat(order, "served")}>
          <Utensils className="mr-2 h-4 w-4" /> Mark as Served
        </DropdownMenuItem>
      );
    }
    if (order.status === "served") {
      actionItems.push(
        <DropdownMenuItem key="completed" onClick={() => handleUpdateOrderStatusAndClearChat(order, "completed")}>
          <CheckCircle className="mr-2 h-4 w-4" /> Mark as Completed
        </DropdownMenuItem>
      );
    }

    if (order.status !== "completed" && order.status !== "cancelled") {
      actionItems.push(
        <DropdownMenuItem key="cancel" onClick={() => handleUpdateOrderStatusAndClearChat(order, "cancelled")} className="text-destructive">
          <XCircle className="mr-2 h-4 w-4" /> Cancel Order
        </DropdownMenuItem>
      );
    }

    if (actionItems.length === 0) {
      return <span className="text-xs text-muted-foreground">No actions</span>;
    }

    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="h-8 w-8 p-0">
            <span className="sr-only">Open menu</span>
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {actionItems}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }, [handleUpdateOrderStatusAndClearChat, handleUpdatePaymentStatus]);

  const currentRestaurantName = user?.role === 'superadmin'
    ? (restaurants.find(r => r.id === selectedRestaurantIdForSuperAdmin)?.name || "All Restaurants")
    : (user?.displayName || 'Your Restaurant');

  if (authLoading) {
    return (
        <div className="container mx-auto py-10 flex justify-center items-center min-h-[calc(100vh-200px)]">
            <Loader2 className="h-12 w-12 animate-spin text-primary" />
            <p className="ml-3 text-lg text-muted-foreground">Verifying access...</p>
        </div>
    );
  }

  return (
    <div className="container mx-auto py-8">
      <Card className="mb-6 shadow-lg border-border">
        <CardHeader className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <ListOrdered className="h-8 w-8 text-primary" />
            <div>
              <CardTitle className="text-2xl text-primary">Order Management</CardTitle>
              <CardDescription>
                Viewing orders for {currentRestaurantName} for today, {format(new Date(), "PPP")}.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        {user?.role === 'superadmin' && (
          <CardContent className="pt-2 pb-4 border-t">
             <Label htmlFor="restaurantSelectForOrders" className="text-sm font-medium text-muted-foreground flex items-center gap-1.5 mb-1">
                <Building className="h-4 w-4" /> Select Restaurant:
            </Label>
            <Select
                value={selectedRestaurantIdForSuperAdmin}
                onValueChange={(value) => setSelectedRestaurantIdForSuperAdmin(value)}
                disabled={isLoadingRestaurants}
            >
                <SelectTrigger id="restaurantSelectForOrders" className="w-full sm:w-[300px] bg-background">
                <SelectValue placeholder={isLoadingRestaurants ? "Loading restaurants..." : "Select restaurant..."} />
                </SelectTrigger>
                <SelectContent>
                <SelectItem value="all">All Restaurants</SelectItem>
                {restaurants.map((restaurant) => (
                    <SelectItem key={restaurant.id} value={restaurant.id}>
                    {restaurant.name}
                    </SelectItem>
                ))}
                </SelectContent>
            </Select>
          </CardContent>
        )}
      </Card>

      <Tabs value={selectedStatus} onValueChange={(value) => setSelectedStatus(value as FilterStatus)}>
        <TabsList className="grid w-full grid-cols-3 sm:grid-cols-6 mb-4">
          <TabsTrigger value="all">All</TabsTrigger>
          {orderStatuses.map(status => (
            <TabsTrigger key={status} value={status} className="capitalize">{status}</TabsTrigger>
          ))}
        </TabsList>

        <Card className="shadow-md">
          <CardContent className="p-0">
            {isLoading ? (
              <div className="p-10 text-center">
                <Loader2 className="mx-auto h-12 w-12 animate-spin text-primary mb-4" />
                <p className="text-muted-foreground">Loading orders for today...</p>
              </div>
            ) : orders.length === 0 ? (
              <div className="p-10 text-center">
                <ShoppingBag className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
                <p className="text-xl font-semibold text-muted-foreground">No orders found.</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[100px]">Order ID</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Total (₹)</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-center w-[100px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {orders.map((order) => (
                    <TableRow key={order.id}>
                      <TableCell className="font-mono text-xs">{order.id.substring(0, 6)}...</TableCell>
                      <TableCell>{order.customerName}</TableCell>
                      <TableCell>₹{order.totalAmount.toFixed(2)}</TableCell>
                      <TableCell>
                        <Badge variant={getStatusBadgeVariant(order.status)}>{order.status}</Badge>
                      </TableCell>
                      <TableCell className="text-center">
                        {renderActionButtons(order)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </Tabs>
    </div>
  );
}
