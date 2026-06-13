"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useAuth } from "@/components/providers";
import { useToast } from "@/components/ui/use-toast";
import { getMenuItems } from "@/lib/firebase/firestore";
import type { MenuItem as MenuItemType } from "@/types";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PlusCircle, Edit, Search } from "lucide-react";
import { Input } from "@/components/ui/input";

const MenuItemDialog = dynamic(() => import("@/components/admin/menu-item-dialog").then(m => m.MenuItemDialog), {
  ssr: false,
  loading: () => <Skeleton className="h-10 w-32" />
});

export default function MenuManagementPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [allMenuItems, setAllMenuItems] = React.useState<MenuItemType[]>([]);
  const [isLoadingMenuItems, setIsLoadingMenuItems] = React.useState(true);
  const [searchTerm, setSearchTerm] = React.useState("");
  const [isDialogOpen, setIsDialogOpen] = React.useState(false);
  const [selectedItemToEdit, setSelectedItemToEdit] = React.useState<MenuItemType | null>(null);
  const [effectiveRestaurantId, setEffectiveRestaurantId] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (user?.role === 'restaurant_admin') setEffectiveRestaurantId(user.restaurantId || null);
  }, [user]);

  const fetchMenu = React.useCallback(async () => {
    if (!effectiveRestaurantId) return;
    setIsLoadingMenuItems(true);
    try {
      const items = await getMenuItems(effectiveRestaurantId);
      setAllMenuItems(items);
    } finally {
      setIsLoadingMenuItems(false);
    }
  }, [effectiveRestaurantId]);

  React.useEffect(() => { fetchMenu(); }, [fetchMenu]);

  const filteredItems = React.useMemo(() => {
    return allMenuItems.filter(item => item.name.toLowerCase().includes(searchTerm.toLowerCase()));
  }, [allMenuItems, searchTerm]);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">Menu Management</h1>
          <p className="text-muted-foreground">Add and organize your restaurant dishes.</p>
        </div>
        <Button onClick={() => { setSelectedItemToEdit(null); setIsDialogOpen(true); }}>
          <PlusCircle className="mr-2 h-4 w-4" /> Add Dish
        </Button>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Search dishes..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-10" />
      </div>

      {isLoadingMenuItems ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {filteredItems.map(item => (
            <Card key={item.id} className="overflow-hidden">
              <div className="relative aspect-video">
                {/* Fixed 412 status: Added unoptimized={true} for Firebase assets */}
                <Image 
                  src={item.imageUrl} 
                  alt={item.name} 
                  fill 
                  className="object-cover" 
                  unoptimized={true} 
                />
              </div>
              <CardHeader className="p-4">
                <CardTitle className="text-lg">{item.name}</CardTitle>
                <CardDescription className="line-clamp-1">{item.description}</CardDescription>
              </CardHeader>
              <CardFooter className="p-4 pt-0 flex justify-between">
                <span className="font-bold text-primary">₹{item.price}</span>
                <Button size="sm" variant="outline" onClick={() => { setSelectedItemToEdit(item); setIsDialogOpen(true); }}>
                  <Edit className="h-4 w-4" />
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      {isDialogOpen && effectiveRestaurantId && (
        <MenuItemDialog 
          isOpen={isDialogOpen} 
          onOpenChange={setIsDialogOpen} 
          menuItemToEdit={selectedItemToEdit} 
          onSaveSuccess={fetchMenu} 
          restaurantId={effectiveRestaurantId} 
        />
      )}
    </div>
  );
}
