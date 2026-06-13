"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { getOrders, getAllRestaurants } from "@/lib/firebase/firestore";
import type { Order, OrderStatus, Restaurant as RestaurantType } from "@/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DollarSign, ShoppingCart, Percent, AlertCircle, Loader2, TrendingUp, CalendarDays, CheckSquare, XSquare, IndianRupee as RupeeIcon, Building } from "lucide-react";
import { format } from "date-fns";
import { useToast } from "@/components/ui/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/components/providers";


export default function AnalyticsPage() {
  const { user, loading: authLoading } = useAuth();
  const searchParams = useSearchParams();
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();

  const [allRestaurants, setAllRestaurants] = useState<RestaurantType[]>([]);
  const [isLoadingAllRestaurants, setIsLoadingAllRestaurants] = useState(false);
  const [selectedRestaurantIdForSuperAdmin, setSelectedRestaurantIdForSuperAdmin] = useState<string>("all");
  const [currentRestaurantName, setCurrentRestaurantName] = useState<string>("All Restaurants");
  
  // Hydration Fix: Initialize with null and set in useEffect
  const [selectedAnalyticsDate, setSelectedAnalyticsDate] = useState<Date | null>(null);

  useEffect(() => {
    setSelectedAnalyticsDate(new Date());
  }, []);

  useEffect(() => {
    if (user?.role === 'superadmin' && !authLoading) {
      const queryRestaurantId = searchParams.get('restaurantId');
      if (queryRestaurantId) {
        setSelectedRestaurantIdForSuperAdmin(queryRestaurantId);
      }
    }
  }, [user, authLoading, searchParams]);


  const effectiveRestaurantIdForFetching = useMemo(() => {
    if (user?.role === 'superadmin') {
      return selectedRestaurantIdForSuperAdmin === "all" ? undefined : selectedRestaurantIdForSuperAdmin;
    }
    return user?.restaurantId;
  }, [user, selectedRestaurantIdForSuperAdmin]);

  useEffect(() => {
    if (user?.role === 'superadmin' && !authLoading) {
      let isMounted = true;
      const fetchRestaurantsForSelector = async () => {
        setIsLoadingAllRestaurants(true);
        try {
          const fetched = await getAllRestaurants();
          if (isMounted) {
            setAllRestaurants(fetched);
          }
        } catch (err) {
          console.error("Failed to fetch restaurants for superadmin selector:", err);
          toast({ variant: "destructive", title: "Error", description: "Could not load restaurants for selector." });
        } finally {
          if (isMounted) {
            setIsLoadingAllRestaurants(false);
          }
        }
      };
      fetchRestaurantsForSelector();
      return () => { isMounted = false; };
    }
  }, [user, authLoading, toast]);

  useEffect(() => {
    if (user?.role === 'superadmin') {
      if (selectedRestaurantIdForSuperAdmin === "all") {
        setCurrentRestaurantName("All Restaurants");
      } else {
        const selectedRestaurant = allRestaurants.find(r => r.id === selectedRestaurantIdForSuperAdmin);
        setCurrentRestaurantName(selectedRestaurant?.name || "Selected Restaurant");
      }
    } else if (user?.displayName) {
      setCurrentRestaurantName(user.displayName);
    } else if (user?.restaurantId) {
        setCurrentRestaurantName(`Restaurant (ID: ${user.restaurantId.substring(0,6)}...)`);
    } else {
        setCurrentRestaurantName("Restaurant");
    }
  }, [user, selectedRestaurantIdForSuperAdmin, allRestaurants]);

  useEffect(() => {
    if (authLoading || !selectedAnalyticsDate) return;

    if (!user) {
      setError("Authentication required to view analytics.");
      setIsLoadingData(false);
      return;
    }

    let isMounted = true;
    const fetchData = async () => {
      if (!isMounted) return;
      setIsLoadingData(true);
      setError(null);
      const restaurantIdToFetch: string | undefined = effectiveRestaurantIdForFetching;

      if (user.role === 'restaurant_admin' && !user.restaurantId) {
        if (isMounted) {
            setError("Restaurant admin account is not configured with a restaurant ID.");
            setOrders([]);
            setIsLoadingData(false);
        }
        toast({
            variant: "destructive",
            title: "Configuration Error",
            description: "Your admin account is not linked to a specific restaurant.",
        });
        return;
      }
      
      try {
        const fetchedOrders = await getOrders(restaurantIdToFetch, undefined, selectedAnalyticsDate);
        if (isMounted) {
          setOrders(fetchedOrders);
        }
      } catch (err) {
        console.error("Failed to fetch orders for analytics:", err);
        const errorMessage = err instanceof Error ? err.message : "An unknown error occurred while fetching orders.";
        if (isMounted) {
            setError(errorMessage);
        }
        toast({
          variant: "destructive",
          title: "Error Loading Analytics Data",
          description: errorMessage,
        });
      } finally {
        if (isMounted) {
          setIsLoadingData(false);
        }
      }
    };
    
    fetchData();

    return () => {
      isMounted = false;
    };
  }, [toast, user, authLoading, effectiveRestaurantIdForFetching, selectedAnalyticsDate]);

  const analyticsData = useMemo(() => {
    if (orders.length === 0) {
      return {
        totalOrders: 0, totalRevenue: 0, averageOrderValue: 0,
        todaysTotalOrders: 0, todaysServedOrders: 0, todaysCancelledOrders: 0, todaysRevenue: 0,
      };
    }
    
    const todaysStats = { total: 0, served: 0, cancelled: 0, revenue: 0 };
    const selectedDateStats = { total: 0, revenue: 0, servedCount: 0 };

    for (const order of orders) {
        todaysStats.total++;
        if (order.status === 'served' || order.status === 'completed') {
            todaysStats.served++;
            todaysStats.revenue += order.totalAmount;
        }
        if (order.status === 'cancelled') {
            todaysStats.cancelled++;
        }
        
        selectedDateStats.total++;
        if (order.status === "completed" || order.status === "served") {
            selectedDateStats.revenue += order.totalAmount;
            selectedDateStats.servedCount++;
        }
    }

    const averageOrderValue = selectedDateStats.servedCount > 0 ? selectedDateStats.revenue / selectedDateStats.servedCount : 0;
    
    return {
        totalOrders: selectedDateStats.total,
        totalRevenue: selectedDateStats.revenue,
        averageOrderValue,
        todaysTotalOrders: todaysStats.total,
        todaysServedOrders: todaysStats.served,
        todaysCancelledOrders: todaysStats.cancelled,
        todaysRevenue: todaysStats.revenue,
    };
  }, [orders]);


  if (authLoading || (user?.role === 'superadmin' && isLoadingAllRestaurants && allRestaurants.length === 0) || !selectedAnalyticsDate) {
    return (
      <div className="flex items-center justify-center min-h-[calc(100vh-150px)]">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
        <p className="ml-4 text-lg text-muted-foreground">
          {authLoading ? "Verifying access..." : (isLoadingAllRestaurants ? "Loading restaurants..." : "Loading analytics data...")}
        </p>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8">
      <Card className="mb-8 shadow-xl border-border">
        <CardHeader>
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
                <TrendingUp className="h-8 w-8 text-primary" />
                <div>
                <CardTitle className="text-3xl font-bold tracking-tight text-primary">Restaurant Analytics</CardTitle>
                <CardDescription className="text-lg text-muted-foreground">
                    {'Key insights for: '}<span className="font-semibold text-foreground">{currentRestaurantName}</span>
                </CardDescription>
                </div>
            </div>
          </div>
            {user?.role === 'superadmin' && (
                <div className="mt-4 pt-4 border-t">
                    <Label htmlFor="restaurantSelectForAnalytics" className="text-sm font-medium text-muted-foreground flex items-center gap-1.5 mb-1">
                        <Building className="h-4 w-4" /> View Analytics For:
                    </Label>
                    <Select
                        value={selectedRestaurantIdForSuperAdmin}
                        onValueChange={(value) => setSelectedRestaurantIdForSuperAdmin(value)}
                        disabled={isLoadingAllRestaurants}
                    >
                        <SelectTrigger id="restaurantSelectForAnalytics" className="w-full sm:w-[300px] bg-background">
                        <SelectValue placeholder={isLoadingAllRestaurants ? "Loading restaurants..." : "Select restaurant..."} />
                        </SelectTrigger>
                        <SelectContent>
                        <SelectItem value="all">All Restaurants</SelectItem>
                        {allRestaurants.map((restaurant) => (
                            <SelectItem key={restaurant.id} value={restaurant.id}>
                            {restaurant.name}
                            </SelectItem>
                        ))}
                        </SelectContent>
                    </Select>
                </div>
            )}
        </CardHeader>
      </Card>
      
      {isLoadingData ? (
          <div className="flex items-center justify-center min-h-[300px]">
            <Loader2 className="h-12 w-12 animate-spin text-primary" />
          </div>
      ) : orders.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center min-h-[300px] text-center p-6">
                <TrendingUp className="h-16 w-16 mb-4 text-muted-foreground" />
                <h2 className="text-2xl font-semibold mb-2">No Order Data Available</h2>
                <p className="text-muted-foreground">
                {currentRestaurantName === "All Restaurants"
                    ? "No orders found across all restaurants for today."
                    : `No orders found for ${currentRestaurantName} for today.`}
                </p>
                <p className="text-center text-sm text-muted-foreground">Once orders start coming in, you will see analytics insights here.</p>
            </CardContent>
          </Card>
      ) : (
          <>
            <Card className="mb-8 shadow-lg">
                <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    <CalendarDays className="h-6 w-6 text-primary" />
                    {"Today's Snapshot"} ({format(selectedAnalyticsDate, "PPP")}) for <span className="text-foreground">{currentRestaurantName}</span>
                </CardTitle>
                </CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <div className="flex items-center gap-3 rounded-lg border p-4 bg-card shadow-sm">
                    <RupeeIcon className="h-8 w-8 text-green-600" />
                    <div>
                    <p className="text-sm font-medium text-muted-foreground">{"Today's Revenue"}</p>
                    <p className="text-2xl font-bold">₹{analyticsData.todaysRevenue.toFixed(2)}</p>
                    </div>
                </div>
                <div className="flex items-center gap-3 rounded-lg border p-4 bg-card shadow-sm">
                    <ShoppingCart className="h-8 w-8 text-blue-500" />
                    <div>
                    <p className="text-sm font-medium text-muted-foreground">{"Today's Total Orders"}</p>
                    <p className="text-2xl font-bold">{analyticsData.todaysTotalOrders}</p>
                    </div>
                </div>
                <div className="flex items-center gap-3 rounded-lg border p-4 bg-card shadow-sm">
                    <CheckSquare className="h-8 w-8 text-green-500" />
                    <div>
                    <p className="text-sm font-medium text-muted-foreground">{"Today's Served/Completed"}</p>
                    <p className="text-2xl font-bold">{analyticsData.todaysServedOrders}</p>
                    </div>
                </div>
                <div className="flex items-center gap-3 rounded-lg border p-4 bg-card shadow-sm">
                    <XSquare className="h-8 w-8 text-red-500" />
                    <div>
                    <p className="text-sm font-medium text-muted-foreground">{"Today's Cancelled Orders"}</p>
                    <p className="text-2xl font-bold">{analyticsData.todaysCancelledOrders}</p>
                    </div>
                </div>
                </CardContent>
            </Card>


            <div className="mb-6">
                <h3 className="text-xl font-semibold mb-1 text-foreground">
                Detailed Metrics for Today ({format(selectedAnalyticsDate, "PPP")})
                <span className="text-sm text-muted-foreground"> ({currentRestaurantName})</span>
                </h3>
            </div>

            <div className="grid gap-6 md:grid-cols-3 mb-8">
                <Card className="shadow-lg">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
                    <DollarSign className="h-5 w-5 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">₹{analyticsData.totalRevenue.toFixed(2)}</div>
                    <p className="text-xs text-muted-foreground">From completed &amp; served orders today</p>
                </CardContent>
                </Card>
                <Card className="shadow-lg">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Total Orders</CardTitle>
                    <ShoppingCart className="h-5 w-5 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">{analyticsData.totalOrders}</div>
                    <p className="text-xs text-muted-foreground">Across all statuses today</p>
                </CardContent>
                </Card>
                <Card className="shadow-lg">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Average Order Value</CardTitle>
                    <Percent className="h-5 w-5 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">₹{analyticsData.averageOrderValue.toFixed(2)}</div>
                    <p className="text-xs text-muted-foreground">For completed &amp; served orders today</p>
                </CardContent>
                </Card>
            </div>
          </>
      )}
    </div>
  );
}
