
"use client";

import React, { useState, useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { updateRestaurantSubscription } from "@/actions/update-restaurant-subscription-action";
import type { Restaurant, SubscriptionPlan } from "@/types";
import { subscriptionPlans } from "@/types";
import { format, isBefore, startOfDay, parseISO, isValid } from "date-fns";
import { cn } from "@/lib/utils";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription as ShadcnFormDescription } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Loader2 } from "lucide-react";


const optionalDateStringSchema = z.preprocess(
  (arg) => (arg === "" || arg === undefined ? null : arg),
  z.string().nullable().refine(val => val === null || /^\d{4}-\d{2}-\d{2}$/.test(val), {
    message: "Date must be in YYYY-MM-DD format or empty.",
  })
);

const subscriptionFormSchema = z.object({
  plan: z.custom<SubscriptionPlan>(val => subscriptionPlans.includes(val as SubscriptionPlan), {
    message: "Invalid subscription plan selected.",
  }),
  startDate: optionalDateStringSchema,
  endDate: optionalDateStringSchema,
  isActive: z.boolean(),
}).refine(data => {
    if (data.startDate && data.endDate) {
        const start = parseISO(data.startDate);
        const end = parseISO(data.endDate);
        if (isValid(start) && isValid(end)) {
            return !isBefore(end, start);
        }
    }
    return true;
  }, {
    message: "End date cannot be before start date.",
    path: ["endDate"],
  });

type SubscriptionFormValues = z.infer<typeof subscriptionFormSchema>;

interface EditSubscriptionDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  restaurant: Restaurant | null;
  onSaveSuccess: () => void;
}

export function EditSubscriptionDialog({ isOpen, onOpenChange, restaurant, onSaveSuccess }: EditSubscriptionDialogProps) {
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<SubscriptionFormValues>({
    resolver: zodResolver(subscriptionFormSchema),
    defaultValues: { plan: "free", startDate: null, endDate: null, isActive: true },
  });

  useEffect(() => {
    if (restaurant && isOpen) {
      form.reset({
        plan: restaurant.subscription?.plan || "free",
        startDate: restaurant.subscription?.startDate?.toDate ? format(restaurant.subscription.startDate.toDate(), "yyyy-MM-dd") : null,
        endDate: restaurant.subscription?.endDate?.toDate ? format(restaurant.subscription.endDate.toDate(), "yyyy-MM-dd") : null,
        isActive: restaurant.subscription?.isActive === undefined ? true : restaurant.subscription.isActive,
      });
    }
  }, [restaurant, form, isOpen]);

  const handleSaveSubscription = async (values: SubscriptionFormValues) => {
    if (!restaurant) return;
    setIsSubmitting(true);
    try {
      const result = await updateRestaurantSubscription({
        restaurantId: restaurant.id,
        ...values,
      });
      
      if (result.success) {
        toast({
          title: "Subscription Updated!",
          description: result.message || `Subscription for "${restaurant.name}" has been updated.`,
        });
        onSaveSuccess();
        onOpenChange(false);
      } else {
        throw new Error(result.message);
      }
    } catch (error: any) {
      console.error("Error calling updateRestaurantSubscription action:", error);
      toast({
        title: "Update Failed",
        description: error.message || "Could not update subscription. Check server logs.",
        variant: "destructive",
        duration: 7000,
      });
    } finally {
      setIsSubmitting(false);
    }
  };
  
  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!isSubmitting) onOpenChange(open);}}>
      <DialogContent className="sm:max-w-lg" onInteractOutside={(e) => { if (isSubmitting) e.preventDefault();}}>
        <DialogHeader>
          <DialogTitle>Edit Subscription for: {restaurant?.name || "N/A"}</DialogTitle>
          <DialogDescription>Manage the subscription plan, dates, and status for this restaurant.</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSaveSubscription)} className="space-y-5 py-2">
            <FormField
              control={form.control}
              name="plan"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Subscription Plan</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value} defaultValue={field.value}>
                    <FormControl><SelectTrigger><SelectValue placeholder="Select a plan" /></SelectTrigger></FormControl>
                    <SelectContent>
                      {subscriptionPlans.map(plan => (<SelectItem key={plan} value={plan} className="capitalize">{plan}</SelectItem>))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="startDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Start Date</FormLabel>
                    <FormControl><Input type="text" placeholder="YYYY-MM-DD" value={field.value || ""} onChange={(e) => field.onChange(e.target.value === "" ? null : e.target.value)} disabled={isSubmitting} /></FormControl>
                    <ShadcnFormDescription className="text-xs">Format: YYYY-MM-DD</ShadcnFormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="endDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>End Date (Optional)</FormLabel>
                    <FormControl><Input type="text" placeholder="YYYY-MM-DD" value={field.value || ""} onChange={(e) => field.onChange(e.target.value === "" ? null : e.target.value)} disabled={isSubmitting} /></FormControl>
                     <ShadcnFormDescription className="text-xs">Format: YYYY-MM-DD</ShadcnFormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="isActive"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm">
                  <div className="space-y-0.5">
                    <FormLabel>Subscription Active</FormLabel>
                    <ShadcnFormDescription className="text-xs">Toggle the active status of this subscription.</ShadcnFormDescription>
                  </div>
                  <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} disabled={isSubmitting} /></FormControl>
                </FormItem>
              )}
            />
            <DialogFooter className="pt-4">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>Cancel</Button>
              <Button type="submit" disabled={isSubmitting}>{isSubmitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...</> : "Save Subscription"}</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
