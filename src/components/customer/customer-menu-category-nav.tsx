
"use client";

import React from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface CustomerMenuCategoryNavProps {
    categories: string[];
    activeCategory: string;
    onCategoryClick: (category: string) => void;
}

export function CustomerMenuCategoryNav({ categories, activeCategory, onCategoryClick }: CustomerMenuCategoryNavProps) {
    return (
        <nav className="sticky top-0 bg-background/80 backdrop-blur-sm z-30 shadow-sm border-b">
            <div className="container mx-auto px-4">
                <div className="flex items-center gap-2 overflow-x-auto py-2 scrollbar-hide">
                    {categories.map(category => (
                        <Button
                            key={category}
                            variant={activeCategory === category ? "secondary" : "ghost"}
                            size="sm"
                            className={cn(
                                "whitespace-nowrap transition-all duration-200",
                                activeCategory === category && "font-bold"
                            )}
                            onClick={() => onCategoryClick(category)}
                        >
                            {category}
                        </Button>
                    ))}
                </div>
            </div>
        </nav>
    );
}

// Helper to hide scrollbar
const scrollbarHide = {
  '.scrollbar-hide': {
    '-ms-overflow-style': 'none', /* IE and Edge */
    'scrollbar-width': 'none', /* Firefox */
  },
  '.scrollbar-hide::-webkit-scrollbar': {
    display: 'none', /* Safari and Chrome */
  }
};

// Inject styles into a style tag
if (typeof window !== 'undefined') {
  const style = document.createElement('style');
  style.innerHTML = `
    .scrollbar-hide {
      -ms-overflow-style: none;
      scrollbar-width: none;
    }
    .scrollbar-hide::-webkit-scrollbar {
      display: none;
    }
  `;
  document.head.appendChild(style);
}
