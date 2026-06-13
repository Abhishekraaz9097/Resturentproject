
"use client";

import React from 'react';
import Image from 'next/image';
import type { Restaurant, BrandingSettings } from '@/types';
import { Utensils } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';

interface CustomerMenuHeaderProps {
    restaurant: Restaurant | null;
    tableNumber: string | null;
    branding: BrandingSettings | null;
}

export function CustomerMenuHeader({ restaurant, tableNumber, branding }: CustomerMenuHeaderProps) {
    return (
        <div className="relative pt-20 pb-10 overflow-hidden">
            {/* Background Image/Gradient */}
            <div className="absolute inset-0 z-0">
                <div className="absolute inset-0 bg-gradient-to-t from-background to-transparent z-10" />
                {branding?.restaurantLogoUrl ? (
                    <Image
                        src={branding.restaurantLogoUrl}
                        alt={`${restaurant?.name || 'Restaurant'} background`}
                        fill
                        className="object-cover scale-150 blur-2xl opacity-30"
                        data-ai-hint="restaurant logo"
                        priority
                    />
                ) : (
                    <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-background to-background" />
                )}
            </div>

            {/* Content */}
            <div className="container mx-auto px-4 relative z-10">
                <div className="flex flex-col md:flex-row items-center justify-between gap-6">
                    <div className="flex items-center gap-4">
                        <div className="relative h-20 w-20 shrink-0 rounded-full overflow-hidden shadow-lg border-2 border-card p-1 glass-card">
                             {branding?.restaurantLogoUrl ? (
                                <Image
                                    src={branding.restaurantLogoUrl}
                                    alt={`${restaurant?.name} Logo`}
                                    fill
                                    className="object-contain"
                                    data-ai-hint="restaurant logo"
                                    priority
                                />
                            ) : (
                                <div className="w-full h-full flex items-center justify-center bg-primary/20">
                                    <Utensils className="h-10 w-10 text-primary" />
                                </div>
                            )}
                        </div>
                        <div className="text-center md:text-left">
                            <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight text-primary drop-shadow-md">{restaurant?.name || <Skeleton className="h-10 w-48"/>}</h1>
                            <p className="text-base text-muted-foreground mt-1">Welcome! Your culinary journey starts here.</p>
                        </div>
                    </div>
                    {tableNumber && (
                         <div className="text-center glass-card p-4 rounded-xl">
                            <span className="text-xs text-muted-foreground block">Table Number</span>
                            <p className="text-4xl font-bold text-primary drop-shadow-lg">{tableNumber}</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
