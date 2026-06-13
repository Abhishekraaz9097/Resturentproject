"use client";

import React, { useEffect, useState, useCallback } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { getAllRestaurants } from "@/lib/firebase/firestore";
import { deleteRestaurant } from "@/actions/delete-restaurant-action";
import { updateRestaurantSubscription } from "@/actions/update-restaurant-subscription-action";
import type { Restaurant } from "@/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { format, isBefore, startOfDay } from "date-fns";
import { ShieldCheck, Loader2, AlertCircle, RefreshCw, Power, PowerOff, PlusCircle, Edit, FilePenLine, UserCog, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";

const CreateUserDialog = dynamic(() => import("@/components/super-admin/create-user-dialog").then(m => m.CreateUserDialog), { 
  ssr: false,
  loading: () => <Skeleton className="h-10 w-32" />
});
const EditSubscriptionDialog = dynamic(() => import("@/components/super-admin/edit-subscription-dialog").then(m => m.EditSubscriptionDialog), { 
  ssr: false,
  loading: () => <Skeleton className="h-10 w-32" />
});
const EditRestaurantUserDialog = dynamic(() => import("@/components/super-admin/edit-user-dialog").then(m => m.EditRestaurantUserDialog), { 
  ssr: false,
  loading: () => <Skeleton className="h-10 w-32" />
});

export default function SuperAdminDashboardPage() {
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();

  const [isCreateUserDialogOpen, setIsCreateUserDialogOpen] = useState(false);
  const [isEditSubscriptionDialogOpen, setIsEditSubscriptionDialogOpen] = useState(false);
  const [restaurantToEditSubscription, setRestaurantToEditSubscription] = useState<Restaurant | null>(null);
  const [isEditUserDialogOpen, setIsEditUserDialogOpen] = useState(false);
  const [restaurantToEditUser, setRestaurantToEditUser] = useState<Restaurant | null>(null);
  const [restaurantToDelete, setRestaurantToDelete] = useState<Restaurant | null>(null);
  const [isDeletingRestaurant, setIsDeletingRestaurant] = useState(false);

  const fetchRestaurants = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const fetchedRestaurants = await getAllRestaurants();
      setRestaurants(fetchedRestaurants);
    } catch (e: any) {
      setError(e.message || "Could not load restaurants.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRestaurants();
  }, [fetchRestaurants]);

  const confirmDeleteRestaurant = async () => {
    if (!restaurantToDelete) return;
    setIsDeletingRestaurant(true);
    try {
      const result = await deleteRestaurant({ restaurantId: restaurantToDelete.id });
      if(result.success) {
        toast({ title: "Restaurant Deleted" });
        fetchRestaurants();
      } else {
        throw new Error(result.message);
      }
    } catch(e: any) {
      toast({ variant: "destructive", title: "Deletion Failed", description: e.message });
    } finally {
      setIsDeletingRestaurant(false);
      setRestaurantToDelete(null);
    }
  };

  const getSubscriptionStatusText = (restaurant: Restaurant): { text: string; variant: "default" | "secondary" | "destructive" | "outline" } => {
    if (!restaurant.subscription) return { text: "Not Assigned", variant: "outline" };
    const { isActive, endDate, plan } = restaurant.subscription;
    if (!isActive) return { text: `Inactive (${plan})`, variant: "destructive" };
    if (endDate && isBefore(endDate.toDate(), startOfDay(new Date()))) return { text: `Expired (${plan})`, variant: "destructive" };
    return { text: `Active (${plan})`, variant: "secondary" };
  };

  return (
    <div className="container mx-auto py-8">
      <Card className="mb-6 shadow-xl">
        <CardHeader className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-10 w-10 text-amber-500" />
            <div>
              <CardTitle className="text-3xl font-bold text-amber-600">Super Admin</CardTitle>
              <CardDescription>Manage all registered restaurants.</CardDescription>
            </div>
          </div>
          <div className="flex gap-2 w-full sm:w-auto">
            <Button onClick={() => setIsCreateUserDialogOpen(true)}><PlusCircle className="mr-2 h-4 w-4" />Create Restaurant</Button>
            <Button variant="outline" onClick={fetchRestaurants}><RefreshCw className={cn("h-4 w-4", isLoading && "animate-spin")} /></Button>
          </div>
        </CardHeader>
      </Card>

      {isLoading ? (
        <div className="flex items-center justify-center py-10"><Loader2 className="h-12 w-12 animate-spin text-primary" /></div>
      ) : error ? (
        <Card className="bg-destructive/10 border-destructive p-6 text-destructive flex items-center gap-2"><AlertCircle /> {error}</Card>
      ) : (
        <Card className="shadow-md">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Restaurant</TableHead>
                <TableHead>Owner Email</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead>Sub. Status</TableHead>
                <TableHead className="text-center">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {restaurants.map((restaurant) => {
                const subStatus = getSubscriptionStatusText(restaurant);
                return (
                  <TableRow key={restaurant.id}>
                    <TableCell className="font-medium text-primary">{restaurant.name}</TableCell>
                    <TableCell className="text-xs">{restaurant.ownerEmail}</TableCell>
                    <TableCell>
                      <Badge variant={restaurant.isActive ? "secondary" : "destructive"}>{restaurant.isActive ? "Active" : "Disabled"}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="capitalize">{restaurant.subscription?.plan || "N/A"}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={subStatus.variant}>{subStatus.text}</Badge>
                    </TableCell>
                    <TableCell className="text-center">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild><Button variant="ghost" size="sm"><Edit className="h-4 w-4" /></Button></DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => { setRestaurantToEditSubscription(restaurant); setIsEditSubscriptionDialogOpen(true); }}><FilePenLine className="h-4 w-4 mr-2"/> Edit Sub</DropdownMenuItem>
                          <DropdownMenuItem onClick={() => { setRestaurantToEditUser(restaurant); setIsEditUserDialogOpen(true); }}><UserCog className="h-4 w-4 mr-2"/> Edit User</DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem className="text-destructive" onClick={() => setRestaurantToDelete(restaurant)}><Trash2 className="h-4 w-4 mr-2"/> Delete</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      )}

      {isCreateUserDialogOpen && <CreateUserDialog isOpen={isCreateUserDialogOpen} onOpenChange={setIsCreateUserDialogOpen} onCreateSuccess={fetchRestaurants} />}
      {isEditSubscriptionDialogOpen && <EditSubscriptionDialog isOpen={isEditSubscriptionDialogOpen} onOpenChange={setIsEditSubscriptionDialogOpen} restaurant={restaurantToEditSubscription} onSaveSuccess={fetchRestaurants} />}
      {isEditUserDialogOpen && <EditRestaurantUserDialog isOpen={isEditUserDialogOpen} onOpenChange={setIsEditUserDialogOpen} restaurant={restaurantToEditUser} onSaveSuccess={fetchRestaurants} />}
      
      <AlertDialog open={!!restaurantToDelete} onOpenChange={(open) => !open && setRestaurantToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Delete Restaurant?</AlertDialogTitle><AlertDialogDescription>This action is irreversible. All data will be lost.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeletingRestaurant}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDeleteRestaurant} className="bg-destructive hover:bg-destructive/90" disabled={isDeletingRestaurant}>
              {isDeletingRestaurant ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Trash2 className="h-4 w-4 mr-2" />} Delete Permanently
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
