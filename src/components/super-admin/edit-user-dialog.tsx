
"use client";

import React, { useState, useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { updateRestaurantUser } from "@/actions/update-restaurant-user-action";
import type { Restaurant } from "@/types";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Loader2 } from "lucide-react";


const editUserFormSchema = z.object({
    newEmail: z.string().email("Please provide a valid email address.").optional().or(z.literal('')),
    newPassword: z.string().min(8, "Password must be at least 8 characters long.")
      .regex(/[A-Z]/, "Password must contain at least one uppercase letter.")
      .regex(/[a-z]/, "Password must contain at least one lowercase letter.")
      .regex(/\d/, "Password must contain at least one number.")
      .regex(/[^A-Za-z0-9]/, "Password must contain at least one special character.").optional().or(z.literal('')),
  }).refine(data => data.newEmail || data.newPassword, {
    message: "Either a new email or a new password must be provided.",
    path: ["newEmail"], 
  });
type EditUserFormValues = z.infer<typeof editUserFormSchema>;

interface EditRestaurantUserDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  restaurant: Restaurant | null;
  onSaveSuccess: () => void;
}

export function EditRestaurantUserDialog({ isOpen, onOpenChange, restaurant, onSaveSuccess }: EditRestaurantUserDialogProps) {
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<EditUserFormValues>({
    resolver: zodResolver(editUserFormSchema),
    defaultValues: { newEmail: "", newPassword: "" },
  });

  useEffect(() => {
    if (restaurant && isOpen) {
      form.reset({
        newEmail: restaurant.ownerEmail || "",
        newPassword: "",
      });
    }
  }, [restaurant, isOpen, form]);

  const handleSaveUser = async (values: EditUserFormValues) => {
    if (!restaurant) return;
    setIsSubmitting(true);
    try {
      const result = await updateRestaurantUser({
        restaurantId: restaurant.id,
        newEmail: values.newEmail || undefined,
        newPassword: values.newPassword || undefined,
      });

      if (result.success) {
        toast({
          title: "User Updated!",
          description: `Credentials for "${restaurant.name}" owner have been updated.`,
        });
        onSaveSuccess();
        onOpenChange(false);
      } else {
        throw new Error(result.message);
      }
    } catch (error: any) {
      toast({
        title: "Update Failed",
        description: error.message || "Could not update user credentials.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent onInteractOutside={(e) => { if (isSubmitting) e.preventDefault(); }}>
        <DialogHeader>
          <DialogTitle>Edit User: {restaurant?.name}</DialogTitle>
          <DialogDescription>Update the login email and/or password for this restaurant&apos;s owner.</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSaveUser)} className="space-y-4 py-2">
            <FormField
              control={form.control}
              name="newEmail"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>New Owner Email</FormLabel>
                  <FormControl><Input type="email" placeholder="owner@example.com" {...field} autoComplete="email" /></FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="newPassword"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>New Password (optional)</FormLabel>
                  <FormControl><Input type="password" placeholder="Leave blank to keep unchanged" {...field} autoComplete="new-password" /></FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter className="pt-4">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>Cancel</Button>
              <Button type="submit" disabled={isSubmitting}>{isSubmitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin"/> Saving...</> : "Save Credentials"}</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
