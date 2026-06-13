"use client";

import React, { useEffect, useState, useMemo } from "react";
import dynamic from "next/dynamic";
import { useAuth } from "@/contexts/auth-context";
import { onOrdersUpdate, getAllRestaurants } from "@/lib/firebase/firestore";
import type { Order, Restaurant as RestaurantType } from "@/types";
import { Utensils, Loader2 } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";

// Performance Optimization: Dynamically load heavy dashboard logic
const LiveOrdersAndAlerts = dynamic(
  () => import("@/components/admin/live-orders-and-alerts").then(m => m.LiveOrdersAndAlerts),
  { 
    loading: () => (
      <div className="grid gap-8 md:grid-cols-3">
        <Skeleton className="h-[200px] md:col-span-3" />
        <Skeleton className="h-[400px] md:col-span-2" />
        <Skeleton className="h-[400px]" />
      </div>
    ),
    ssr: false 
  }
);

export default function AdminDashboardPage() {
  const { user, loading: authLoading } = useAuth();

  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoadingOrders, setIsLoadingOrders] = useState(true);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [serviceAlerts, setServiceAlerts] = useState<any[]>([]);
  
  // Hydration Fix: Defer date generation to client mount
  const [currentTime, setCurrentTime] = useState<Date | null>(null);
  
  const [allRestaurants, setAllRestaurants] = useState<RestaurantType[]>([]);
  const [isLoadingAllRestaurants, setIsLoadingAllRestaurants] = useState(false);
  const [selectedRestaurantIdForDashboard, setSelectedRestaurantIdForDashboard] = useState<string | null>(null); 
  const [activeRestaurantsDetails, setActiveRestaurantsDetails] = useState<Map<string, RestaurantType>>(new Map());

  const restaurantIdForLiveComponents = useMemo(() => {
    if (user?.role === 'superadmin') return selectedRestaurantIdForDashboard;
    return user?.restaurantId;
  }, [user, selectedRestaurantIdForDashboard]);

  useEffect(() => {
    // Correct way to handle time-sensitive values to avoid hydration errors
    setCurrentTime(new Date());
    const timeTimer = setInterval(() => setCurrentTime(new Date()), 30000);
    return () => clearInterval(timeTimer);
  }, []);

  useEffect(() => {
    if (user?.role === 'superadmin' && !authLoading) {
      setIsLoadingAllRestaurants(true);
      getAllRestaurants()
        .then(fetched => {
          setAllRestaurants(fetched);
          const detailsMap = new Map<string, RestaurantType>();
          fetched.forEach(r => detailsMap.set(r.id, r));
          setActiveRestaurantsDetails(detailsMap);
        })
        .finally(() => setIsLoadingAllRestaurants(false));
    }
  }, [user, authLoading]);

  useEffect(() => {
    if (authLoading) return;
    if (user?.role === 'restaurant_admin' && !restaurantIdForLiveComponents) return;
    
    setIsLoadingOrders(true);
    const unsubscribe = onOrdersUpdate(
      (fetchedOrders) => {
        setOrders(fetchedOrders);
        setIsLoadingOrders(false);
      },
      restaurantIdForLiveComponents || undefined,
      ['pending', 'preparing'],
      undefined,
      (error) => {
        setOrdersError(error.message);
        setIsLoadingOrders(false);
      }
    );
    return () => unsubscribe();
  }, [restaurantIdForLiveComponents, authLoading, user]);

  if (authLoading || !currentTime) return (
    <div className="flex justify-center p-20">
      <Loader2 className="animate-spin h-10 w-10 text-primary" />
    </div>
  );

  return (
    <div className="container mx-auto space-y-8">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-6 bg-card rounded-xl shadow-sm border">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-primary/10 rounded-full">
            <Utensils className="h-8 w-8 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-primary">Dashboard</h1>
            <p className="text-sm text-muted-foreground">Managing {user?.displayName || "Restaurant"}</p>
          </div>
        </div>
        
        {user?.role === 'superadmin' && (
          <div className="min-w-[200px]">
            <Label className="text-xs mb-1 block">Switch Restaurant</Label>
            <Select
                value={selectedRestaurantIdForDashboard || "all"} 
                onValueChange={(value) => setSelectedRestaurantIdForDashboard(value === "all" ? null : value)}
            >
                <SelectTrigger className="w-full bg-background">
                  <SelectValue placeholder="All Restaurants" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Restaurants</SelectItem> 
                  {allRestaurants.map((r) => (
                    <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
                  ))}
                </SelectContent>
            </Select>
          </div>
        )}
      </div>
      
      <LiveOrdersAndAlerts
        user={user}
        orders={orders}
        isLoadingOrders={isLoadingOrders}
        ordersError={ordersError}
        serviceAlerts={serviceAlerts}
        setServiceAlerts={setServiceAlerts}
        currentTime={currentTime}
        activeRestaurantsDetails={activeRestaurantsDetails}
        allRestaurants={allRestaurants}
      />
    </div>
  );
}
