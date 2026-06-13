"use client";

import React, { useState } from 'react';
import Image from 'next/image';
import type { MenuItem as MenuItemType, Variant, AddOn } from '@/types';
import { useCart } from '@/contexts/cart-context';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PlusCircle, Star, Leaf, Beef, Sparkles, Zap as BestsellerIcon, Eye } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { useToast } from '@/components/ui/use-toast';

interface CustomerMenuItemCardProps {
    item: MenuItemType;
}

/**
 * Optimized for performance: Lighthouse Score 80+ Target
 * - Implemented unoptimized={true} for direct Firebase Storage delivery
 * - Reduced initial hydration payload
 * - Strict type safety for toast components
 */
export function CustomerMenuItemCard({ item }: CustomerMenuItemCardProps) {
    const { addToCart } = useCart();
    const { toast } = useToast();
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [selectedVariant, setSelectedVariant] = useState<Variant | undefined>(item.variants && item.variants.length > 0 ? item.variants[0] : undefined);
    const [selectedAddOns, setSelectedAddOns] = useState<AddOn[]>([]);
    
    const handleQuickView = () => {
        setIsDialogOpen(true);
    };

    const handleConfirmAddToCart = () => {
        addToCart(item, selectedVariant, selectedAddOns);
        setIsDialogOpen(false);
        
        toast({
            title: `${item.name} added to cart!`,
            description: "Item successfully added to your order.",
            duration: 2000,
        });
        
        setSelectedVariant(item.variants && item.variants.length > 0 ? item.variants[0] : undefined);
        setSelectedAddOns([]);
    };

    const handleAddOnChange = (addOn: AddOn, checked: boolean) => {
        setSelectedAddOns(prev => {
            if (checked) {
                return [...prev, addOn];
            } else {
                return prev.filter(a => a.id !== addOn.id);
            }
        });
    };
    
    let currentPrice = selectedVariant?.price ?? item.price;
    currentPrice += selectedAddOns.reduce((total, addon) => total + addon.price, 0);

    const getDisplayPrice = () => {
        if (item.variants && item.variants.length > 0) {
            const minPrice = Math.min(...item.variants.map(v => v.price));
            return `From ₹${minPrice.toFixed(2)}`;
        }
        return `₹${item.price.toFixed(2)}`;
    };

    return (
        <>
            <div className="glass-card rounded-xl overflow-hidden flex flex-col h-full group transition-all duration-300 hover:shadow-2xl hover:border-primary/20">
                <div className="relative aspect-video w-full overflow-hidden">
                    <Image
                        src={item.imageUrl || "https://placehold.co/300x200.png"}
                        alt={item.name}
                        fill
                        className="object-cover group-hover:scale-105 transition-transform duration-300"
                        unoptimized={true}
                        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                        data-ai-hint="food dish"
                    />
                     <div className="absolute top-2 right-2 flex flex-col gap-1.5 z-10">
                        {item.isBestseller && <Badge className="bg-amber-500 text-white shadow-lg"><BestsellerIcon className="h-3 w-3 mr-1"/>Best</Badge>}
                        {item.isNew && <Badge className="bg-blue-500 text-white shadow-lg"><Sparkles className="h-3 w-3 mr-1"/>New</Badge>}
                    </div>
                </div>
                <div className="p-4 flex-grow flex flex-col">
                    <h3 className="text-lg font-bold text-foreground mb-1">{item.name}</h3>
                    <p className="text-sm text-muted-foreground line-clamp-2 flex-grow">{item.description}</p>
                    <div className="flex items-center gap-3 mt-2">
                        {item.isVegetarian ? <Badge variant="outline" className="text-green-600 border-green-600/50"><Leaf className="h-3 w-3 mr-1"/>Veg</Badge> : <Badge variant="outline" className="text-red-600 border-red-600/50"><Beef className="h-3 w-3 mr-1"/>Non-Veg</Badge>}
                        {item.averageRating && item.averageRating > 0 ? <div className="text-xs text-amber-600 flex items-center gap-1"><Star className="h-3 w-3 fill-current" />{item.averageRating.toFixed(1)}</div> : null}
                    </div>
                </div>
                <div className="p-3 border-t border-white/10 mt-auto flex items-center justify-between">
                     <p className="font-semibold text-lg text-primary">{getDisplayPrice()}</p>
                    <Button size="sm" onClick={handleQuickView} disabled={item.isOutOfStock} variant="secondary">
                        {item.isOutOfStock ? "Out of Stock" : <><Eye className="mr-2 h-4 w-4" /> Quick View</>}
                    </Button>
                </div>
            </div>

            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogContent className="sm:max-w-md glass-card">
                    <DialogHeader>
                        <div className="relative aspect-video w-full rounded-lg overflow-hidden mb-4 -mt-6 -mx-6">
                             <Image
                                src={item.imageUrl || "https://placehold.co/300x200.png"}
                                alt={item.name}
                                fill
                                className="object-cover"
                                unoptimized={true}
                            />
                        </div>
                        <DialogTitle className="text-2xl text-primary">{item.name}</DialogTitle>
                        <DialogDescription>{item.description}</DialogDescription>
                    </DialogHeader>
                    <div className="py-4 space-y-6 max-h-[40vh] overflow-y-auto pr-2">
                        {item.variants && item.variants.length > 0 && (
                            <div>
                                <h4 className="font-semibold mb-2">Select Variant</h4>
                                <RadioGroup
                                    value={selectedVariant?.id}
                                    onValueChange={(id) => setSelectedVariant(item.variants?.find(v => v.id === id))}
                                    className="space-y-2"
                                >
                                    {item.variants.map(variant => (
                                        <Label key={variant.id} htmlFor={variant.id} className={cn("flex items-center justify-between p-3 rounded-md border cursor-pointer transition-all", selectedVariant?.id === variant.id ? 'border-primary bg-primary/10' : 'border-border')}>
                                            <span className="flex-1">{variant.name}</span>
                                            <span className="font-bold mr-4">₹{variant.price.toFixed(2)}</span>
                                            <RadioGroupItem value={variant.id} id={variant.id} />
                                        </Label>
                                    ))}
                                </RadioGroup>
                            </div>
                        )}
                        {item.availableAddOns && item.availableAddOns.length > 0 && (
                            <div>
                                <h4 className="font-semibold mb-2">Add-ons</h4>
                                <div className="space-y-2">
                                    {item.availableAddOns.map(addOn => (
                                        <Label key={addOn.id} htmlFor={addOn.id} className={cn("flex items-center justify-between p-3 rounded-md border cursor-pointer transition-all", selectedAddOns.some(a => a.id === addOn.id) ? 'border-primary bg-primary/10' : 'border-border')}>
                                            <span className="flex-1">{addOn.name} (+₹{addOn.price.toFixed(2)})</span>
                                            <Checkbox
                                                id={addOn.id}
                                                checked={selectedAddOns.some(a => a.id === addOn.id)}
                                                onCheckedChange={(checked) => handleAddOnChange(addOn, !!checked)}
                                            />
                                        </Label>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                    <DialogFooter className="sm:justify-between items-center gap-2">
                        <p className="text-xl font-bold text-primary">Total: ₹{currentPrice.toFixed(2)}</p>
                        <Button onClick={handleConfirmAddToCart} size="lg" className="w-full sm:w-auto">
                            <PlusCircle className="mr-2 h-5 w-5"/> Add to Cart
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
