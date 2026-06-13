"use client";

import React, { useEffect, useState, useRef, useCallback } from "react";
import Image from "next/image";
import { useForm, useFieldArray } from "react-hook-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/use-toast";
import { addMenuItem, updateMenuItem } from "@/lib/firebase/firestore";
import { uploadImageAndGetURL, deleteImageByUrl } from "@/lib/firebase/storage";
import type { MenuItem as MenuItemType, Variant, AddOn } from "@/types";
import { categories } from "@/types";
import { UploadCloud, XCircle, Loader2, PlusCircle, Trash2, Tags, Sparkles, Zap, Timer } from "lucide-react";


interface MenuItemFormValues {
  name: string;
  description: string;
  price: number;
  category: (typeof categories)[number];
  prepTimeMinutes?: number;
  imageUrl: string;
  isVegetarian: "true" | "false";
  isOutOfStock: boolean;
  availableAddOns?: AddOn[];
  variants?: Variant[];
  isBestseller?: boolean;
  isNew?: boolean;
  tags?: string;
}

interface MenuItemDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  menuItemToEdit?: MenuItemType | null;
  onSaveSuccess: () => void;
  restaurantId: string;
}

const PLACEHOLDER_IMAGE_URL = "https://placehold.co/300x200.png";

export function MenuItemDialog({
  isOpen,
  onOpenChange,
  menuItemToEdit,
  onSaveSuccess,
  restaurantId,
}: MenuItemDialogProps) {
  const { toast } = useToast();
  const [isSaving, setIsSaving] = useState(false);

  const [selectedImageFile, setSelectedImageFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(PLACEHOLDER_IMAGE_URL);
  const imageFileInputRef = useRef<HTMLInputElement>(null);

  const form = useForm<MenuItemFormValues>({
    defaultValues: {
      name: "",
      description: "",
      price: 0,
      prepTimeMinutes: undefined,
      category: categories[0],
      imageUrl: PLACEHOLDER_IMAGE_URL,
      isVegetarian: "true",
      isOutOfStock: false,
      availableAddOns: [],
      variants: [],
      isBestseller: false,
      isNew: false,
      tags: "",
    },
  });

  const { fields: addOnFields, append: appendAddOn, remove: removeAddOn } = useFieldArray({
    control: form.control,
    name: "availableAddOns",
  });

  const { fields: variantFields, append: appendVariant, remove: removeVariant } = useFieldArray({
    control: form.control,
    name: "variants",
  });

  useEffect(() => {
    if (isOpen) {
      if (menuItemToEdit) {
        form.reset({
          name: menuItemToEdit.name || "",
          description: menuItemToEdit.description || "",
          price: menuItemToEdit.price || 0,
          category: menuItemToEdit.category || categories[0],
          prepTimeMinutes: menuItemToEdit.prepTimeMinutes || undefined,
          imageUrl: menuItemToEdit.imageUrl || PLACEHOLDER_IMAGE_URL,
          isVegetarian: String(menuItemToEdit.isVegetarian === undefined ? true : menuItemToEdit.isVegetarian) as "true" | "false",
          isOutOfStock: menuItemToEdit.isOutOfStock || false,
          availableAddOns: menuItemToEdit.availableAddOns?.map(a => ({...a, id: a.id || (Date.now() + Math.random()).toString() })) || [],
          variants: menuItemToEdit.variants?.map(v => ({ ...v, id: v.id || (Date.now() + Math.random()).toString() })) || [],
          isBestseller: menuItemToEdit.isBestseller || false,
          isNew: menuItemToEdit.isNew || false,
          tags: menuItemToEdit.tags?.join(", ") || "",
        });
        setImagePreviewUrl(menuItemToEdit.imageUrl || PLACEHOLDER_IMAGE_URL);
      } else {
        form.reset({
          name: "",
          description: "",
          price: 0,
          prepTimeMinutes: undefined,
          category: categories[0],
          imageUrl: PLACEHOLDER_IMAGE_URL,
          isVegetarian: "true",
          isOutOfStock: false,
          availableAddOns: [],
          variants: [],
          isBestseller: false,
          isNew: false,
          tags: "",
        });
        setImagePreviewUrl(PLACEHOLDER_IMAGE_URL);
      }
      setSelectedImageFile(null);
      if (imageFileInputRef.current) imageFileInputRef.current.value = "";
    }
  }, [menuItemToEdit, form, isOpen]);

  const handleImageFileChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setSelectedImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result as string;
        setImagePreviewUrl(result);
        form.setValue("imageUrl", result, { shouldValidate: true });
      };
      reader.readAsDataURL(file);
    }
  }, [form]);

  const handleRemoveImage = useCallback(() => {
    setSelectedImageFile(null);
    setImagePreviewUrl(PLACEHOLDER_IMAGE_URL);
    form.setValue("imageUrl", PLACEHOLDER_IMAGE_URL, { shouldValidate: true });
    if (imageFileInputRef.current) imageFileInputRef.current.value = "";
  }, [form]);

  const onSubmit = useCallback(async (values: MenuItemFormValues) => {
    if (!restaurantId) {
      toast({ title: "Error", description: "Restaurant ID is missing. Cannot save item.", variant: "destructive" });
      return;
    }
    setIsSaving(true);
    let finalImageUrl = values.imageUrl;
    const oldImageUrl = menuItemToEdit?.imageUrl;
    
    try {
      if (selectedImageFile) {
        if (oldImageUrl && !oldImageUrl.includes("placehold.co") && !oldImageUrl.startsWith("blob:")) {
            try {
                await deleteImageByUrl(oldImageUrl);
            } catch (deleteError) {
                console.warn("[MenuItemDialog] Failed to delete old image.", deleteError);
            }
        }
        const uploadPath = `restaurants/${restaurantId}/public/menu_items`;
        finalImageUrl = await uploadImageAndGetURL(selectedImageFile, uploadPath);

      } else if (imagePreviewUrl === PLACEHOLDER_IMAGE_URL && oldImageUrl && !oldImageUrl.includes("placehold.co") && !oldImageUrl.startsWith("blob:")) {
         try {
            await deleteImageByUrl(oldImageUrl);
        } catch (deleteError) {
            console.warn("[MenuItemDialog] Failed to delete old image.", deleteError);
        }
        finalImageUrl = PLACEHOLDER_IMAGE_URL;
      }

      const dataToSave: Omit<MenuItemType, "id" | "createdAt" | "updatedAt" | "averageRating" | "ratingCount" | "restaurantId"> = {
        name: values.name,
        description: values.description,
        price: Number(values.price),
        category: values.category,
        prepTimeMinutes: values.prepTimeMinutes ? Number(values.prepTimeMinutes) : undefined,
        imageUrl: finalImageUrl,
        isVegetarian: values.isVegetarian === "true",
        isOutOfStock: values.isOutOfStock,
        availableAddOns: values.availableAddOns?.filter(a => a.name.trim() !== "").map(a => ({...a, price: Number(a.price)})),
        variants: values.variants?.filter(v => v.name.trim() !== "").map(v => ({...v, price: Number(v.price)})),
        isBestseller: values.isBestseller,
        isNew: values.isNew,
        tags: values.tags ? values.tags.split(',').map(tag => tag.trim()).filter(tag => tag !== '') : [],
      };

      if (menuItemToEdit) {
        await updateMenuItem(restaurantId, menuItemToEdit.id, dataToSave);
        toast({ title: "Success", description: "Menu item updated successfully." });
      } else {
        await addMenuItem(restaurantId, dataToSave);
        toast({ title: "Success", description: "Menu item added successfully." });
      }
      onSaveSuccess();
      onOpenChange(false);

    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Save Failed",
        description: error.message || "Could not save menu item.",
      });
    } finally {
      setIsSaving(false);
    }
  }, [restaurantId, menuItemToEdit, onSaveSuccess, onOpenChange, toast, selectedImageFile, imagePreviewUrl]);

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto" aria-describedby="menu-item-dialog-description">
        <DialogHeader>
          <DialogTitle>{menuItemToEdit ? "Edit Menu Item" : "Add New Menu Item"}</DialogTitle>
          <DialogDescription id="menu-item-dialog-description">
            {menuItemToEdit ? "Update the details of this menu item." : "Fill in the details to add a new item to your menu."}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 py-2 pr-1">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Dish Name</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g., Margherita Pizza" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Textarea placeholder="e.g., Classic pizza with tomato, mozzarella, and basil." {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="price"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Base Price (₹)</FormLabel>
                    <FormControl>
                      <Input type="number" step="0.01" placeholder="e.g., 250.00" {...field} value={field.value ?? ''} />
                    </FormControl>
                    <FormDescription className="text-xs">Base price if no variants.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
               <FormField
                control={form.control}
                name="prepTimeMinutes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center gap-1.5"><Timer className="h-4 w-4"/>Prep Time (mins)</FormLabel>
                    <FormControl>
                      <Input type="number" step="1" placeholder="e.g., 15" {...field} value={field.value ?? ''} />
                    </FormControl>
                    <FormDescription className="text-xs">Estimated prep time.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="category"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Category</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a category" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {categories.map((cat) => (
                        <SelectItem key={cat} value={cat}>
                          {cat}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormItem>
              <FormLabel>Menu Item Image</FormLabel>
              <div className="mt-1 flex flex-col items-center space-y-3">
                {imagePreviewUrl && (
                  <div className="relative group w-full max-w-[300px] aspect-video rounded-md overflow-hidden border border-muted-foreground/20 shadow-sm">
                    <Image
                      src={imagePreviewUrl}
                      alt="Image Preview"
                      fill
                      style={{ objectFit: "cover" }}
                      className="group-hover:opacity-75 transition-opacity"
                      data-ai-hint="food item"
                      unoptimized={true}
                      sizes="(max-width: 640px) 100vw, 300px"
                    />
                     {imagePreviewUrl !== PLACEHOLDER_IMAGE_URL && (
                        <Button
                        type="button"
                        variant="destructive"
                        size="icon"
                        className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity rounded-full h-7 w-7"
                        onClick={handleRemoveImage}
                        aria-label="Remove image"
                        >
                        <XCircle className="h-4 w-4" />
                        </Button>
                    )}
                  </div>
                )}
                <Button type="button" variant="outline" onClick={() => imageFileInputRef.current?.click()} className="w-full max-w-[300px]">
                  <UploadCloud className="mr-2 h-4 w-4" />
                  {selectedImageFile ? `Change Image (${(selectedImageFile.size / 1024).toFixed(1)} KB)` : (imagePreviewUrl && imagePreviewUrl !== PLACEHOLDER_IMAGE_URL ? "Change Image" : "Upload Image")}
                </Button>
                <FormControl>
                  <Input
                    type="file"
                    accept="image/png, image/jpeg, image/gif, image/webp"
                    className="hidden"
                    onChange={handleImageFileChange}
                    ref={imageFileInputRef}
                    name="imageUpload"
                  />
                </FormControl>
                 <FormField
                    control={form.control}
                    name="imageUrl"
                    render={({ fieldState }) => <FormMessage>{fieldState.error?.message}</FormMessage>}
                  />
              </div>
            </FormItem>

            <FormField
              control={form.control}
              name="isVegetarian"
              render={({ field }) => (
                <FormItem className="space-y-3">
                  <FormLabel>Type</FormLabel>
                  <FormControl>
                    <RadioGroup
                      onValueChange={field.onChange}
                      value={String(field.value)}
                      className="flex space-x-4"
                    >
                      <FormItem className="flex items-center space-x-2 space-y-0">
                        <FormControl><RadioGroupItem value="true" id="isVegTrue" /></FormControl>
                        <FormLabel htmlFor="isVegTrue" className="font-normal">Veg</FormLabel>
                      </FormItem>
                      <FormItem className="flex items-center space-x-2 space-y-0">
                        <FormControl><RadioGroupItem value="false" id="isVegFalse" /></FormControl>
                        <FormLabel htmlFor="isVegFalse" className="font-normal">Non-Veg</FormLabel>
                      </FormItem>
                    </RadioGroup>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
              <FormField
                control={form.control}
                name="isOutOfStock"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm h-fit">
                    <div className="space-y-0.5">
                      <FormLabel>Out of Stock</FormLabel>
                      <FormDescription className="text-xs">
                        Mark as unavailable.
                      </FormDescription>
                    </div>
                    <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="isNew"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm h-fit">
                    <div className="space-y-0.5">
                      <FormLabel className="flex items-center gap-1"><Sparkles className="h-4 w-4 text-blue-500"/>Mark as New</FormLabel>
                      <FormDescription className="text-xs">
                        Highlight as a new item.
                      </FormDescription>
                    </div>
                    <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="isBestseller"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm h-fit">
                    <div className="space-y-0.5">
                      <FormLabel className="flex items-center gap-1"><Zap className="h-4 w-4 text-amber-500"/>Mark as Bestseller</FormLabel>
                      <FormDescription className="text-xs">
                        Highlight as a bestseller.
                      </FormDescription>
                    </div>
                    <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                  </FormItem>
                )}
              />
            </div>

             <FormField
              control={form.control}
              name="tags"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center gap-1"><Tags className="h-4 w-4 text-muted-foreground" />Tags (Optional)</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g., Spicy, Healthy, Kids Favourite" {...field} />
                  </FormControl>
                  <FormDescription>Comma-separated list of tags. Helps customers filter.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />


            <div className="space-y-3 p-3 border rounded-md">
              <div className="flex justify-between items-center">
                <h3 className="text-md font-medium">Variants (e.g., Small, Medium, Large)</h3>
                <Button type="button" size="sm" variant="outline" onClick={() => appendVariant({ id: (Date.now() + Math.random()).toString(), name: '', price: 0 })}>
                  <PlusCircle className="mr-2 h-4 w-4" /> Add Variant
                </Button>
              </div>
              {variantFields.length === 0 && <p className="text-xs text-muted-foreground">No variants defined. Base price will be used.</p>}
              {variantFields.map((field, index) => (
                <div key={field.id} className="flex items-end gap-2 p-2 border rounded bg-muted/50">
                  <FormField
                    control={form.control}
                    name={`variants.${index}.name`}
                    render={({ field: subField }) => (
                      <FormItem className="flex-1">
                        <FormLabel className="text-xs">Variant Name</FormLabel>
                        <FormControl><Input placeholder="e.g., Small" {...subField} /></FormControl>
                        <FormMessage className="text-xs" />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name={`variants.${index}.price`}
                    render={({ field: subField }) => (
                      <FormItem className="w-28">
                        <FormLabel className="text-xs">Price (₹)</FormLabel>
                        <FormControl><Input type="number" step="0.01" placeholder="e.g., 150" {...subField} value={subField.value ?? ''} /></FormControl>
                        <FormMessage className="text-xs" />
                      </FormItem>
                    )}
                  />
                  <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => removeVariant(index)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>

            <div className="space-y-3 p-3 border rounded-md">
              <div className="flex justify-between items-center">
                <h3 className="text-md font-medium">Available Add-ons (e.g., Extra Cheese)</h3>
                <Button type="button" size="sm" variant="outline" onClick={() => appendAddOn({ id: (Date.now() + Math.random()).toString(), name: '', price: 0 })}>
                  <PlusCircle className="mr-2 h-4 w-4" /> Add Add-on
                </Button>
              </div>
              {addOnFields.length === 0 && <p className="text-xs text-muted-foreground">No add-ons defined for this item.</p>}
              {addOnFields.map((field, index) => (
                <div key={field.id} className="flex items-end gap-2 p-2 border rounded bg-muted/50">
                  <FormField
                    control={form.control}
                    name={`availableAddOns.${index}.name`}
                    render={({ field: subField }) => (
                      <FormItem className="flex-1">
                        <FormLabel className="text-xs">Add-on Name</FormLabel>
                        <FormControl><Input placeholder="e.g., Extra Cheese" {...subField} /></FormControl>
                        <FormMessage className="text-xs" />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name={`availableAddOns.${index}.price`}
                    render={({ field: subField }) => (
                      <FormItem className="w-28">
                        <FormLabel className="text-xs">Price (+₹)</FormLabel>
                        <FormControl><Input type="number" step="0.01" placeholder="e.g., 30" {...subField} value={subField.value ?? ''} /></FormControl>
                        <FormMessage className="text-xs" />
                      </FormItem>
                    )}
                  />
                  <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => removeAddOn(index)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>

            <DialogFooter className="pt-4">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSaving}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSaving || !restaurantId}>
                {isSaving ? (
                    <div className="flex items-center">
                        <Loader2 className="animate-spin rounded-full h-4 w-4 border-b-current border-r-current mr-2"/>
                        Saving...
                    </div>
                ) : (menuItemToEdit ? "Save Changes" : "Add Item")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
