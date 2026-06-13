
"use client";

import React, { useEffect, useMemo, useState, useRef } from 'react';
import type { Restaurant, BrandingSettings, MenuItem as MenuItemType, PaymentSettings } from '@/types';
import { CustomerMenuHeader } from '@/components/customer/customer-menu-header';
import { CustomerMenuCategoryNav } from '@/components/customer/customer-menu-category-nav';
import { CustomerMenuItemCard } from '@/components/customer/customer-menu-item-card';
import { CustomerCartSheet } from '@/components/customer/customer-cart-sheet';
import { useCart } from '@/contexts/cart-context';
import { Utensils } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';

interface MenuPageClientContentProps {
  restaurant: Restaurant;
  branding: BrandingSettings | null;
  paymentSettings: PaymentSettings | null;
  menuItems: MenuItemType[];
  tableNumber: string;
  sessionId: string;
}

export default function MenuPageClientContent({ restaurant, branding, paymentSettings, menuItems, tableNumber, sessionId }: MenuPageClientContentProps) {
  const { clearCart } = useCart();
  const [activeCategory, setActiveCategory] = useState<string>("");
  const categoryRefs = useRef<Record<string, HTMLElement>>({});

  useEffect(() => {
    // Note: Anonymous sign-in is now handled globally in src/app/layout.tsx
    // to ensure UID is available as early as possible for session locking.
    
    // Clear cart on initial load for a new session for this table
    clearCart();
  }, [clearCart]);

  const categories = useMemo(() => {
    if (!menuItems) return [];
    const allCategoriesInOrder = menuItems.map(item => item.category);
    return [...new Set(allCategoriesInOrder)];
  }, [menuItems]);

  useEffect(() => {
    if (categories.length > 0 && !activeCategory) {
      setActiveCategory(categories[0]);
    }
  }, [categories, activeCategory]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            setActiveCategory(entry.target.id);
          }
        });
      },
      { rootMargin: "-50% 0px -50% 0px", threshold: 0 }
    );

    const refs = categoryRefs.current;
    Object.values(refs).forEach(ref => {
      if (ref) observer.observe(ref);
    });

    return () => {
      Object.values(refs).forEach(ref => {
        if (ref) observer.unobserve(ref);
      });
    };
  }, [menuItems]);

  const handleCategoryClick = (category: string) => {
    const element = categoryRefs.current[category];
    if (element) {
        const yOffset = -80; // offset to account for sticky header
        const y = element.getBoundingClientRect().top + window.scrollY + yOffset;
        window.scrollTo({ top: y, behavior: 'smooth' });
    }
  };


  return (
      <div className="bg-background min-h-screen">
        <CustomerMenuHeader restaurant={restaurant} tableNumber={tableNumber} branding={branding} />
        <CustomerMenuCategoryNav categories={categories} activeCategory={activeCategory} onCategoryClick={handleCategoryClick} />
        
        <main className="container mx-auto px-4 py-8 pb-32">
          {menuItems.length === 0 ? (
            <div className="text-center py-20">
                <Utensils className="mx-auto h-16 w-16 text-muted-foreground/50 mb-4" />
                <h2 className="text-2xl font-bold text-foreground">Menu Coming Soon!</h2>
                <p className="text-muted-foreground mt-2">The menu for this restaurant is currently being updated.</p>
            </div>
          ) : (
            categories.map(category => (
                <section 
                    key={category} 
                    id={category} 
                    ref={el => { if(el) categoryRefs.current[category] = el; }}
                    className="mb-16 scroll-mt-24"
                >
                <h2 className="text-3xl font-bold tracking-tight text-foreground mb-6">{category}</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {menuItems.filter(item => item.category === category).map(item => (
                        <CustomerMenuItemCard key={item.id} item={item} />
                    ))}
                </div>
                </section>
            ))
          )}
        </main>

        <CustomerCartSheet restaurantId={restaurant.id} tableNumber={tableNumber} sessionId={sessionId} paymentSettings={paymentSettings} />
      </div>
  );
}
