
"use client";

import React, { useState, useMemo } from 'react';
import { Star } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StarRatingProps {
  count: number;
  value: number;
  inactiveColor?: string;
  size?: number;
  activeColor?: string;
  onChange?: (value: number) => void;
  className?: string;
  disabled?: boolean;
}

export function StarRating({
  count,
  value,
  inactiveColor = 'hsl(var(--muted-foreground) / 0.3)',
  size = 24,
  activeColor = 'hsl(var(--primary))',
  onChange,
  className,
  disabled = false,
}: StarRatingProps) {
  const [hoverValue, setHoverValue] = useState<number | undefined>(undefined);
  const stars = useMemo(() => Array.from({ length: count }, (_, i) => i + 1), [count]);

  const activeStyle = useMemo(() => ({
    width: `${size}px`,
    height: `${size}px`,
    color: activeColor,
    fill: activeColor,
  }), [size, activeColor]);

  const inactiveStyle = useMemo(() => ({
    width: `${size}px`,
    height: `${size}px`,
    color: inactiveColor,
    fill: 'transparent', // Use transparent fill for inactive for better visuals
  }), [size, inactiveColor]);


  const handleClick = (newValue: number) => {
    if (disabled || !onChange) return;
    onChange(newValue);
  };

  const handleMouseOver = (newValue: number) => {
    if (disabled) return;
    setHoverValue(newValue);
  };

  const handleMouseLeave = () => {
    if (disabled) return;
    setHoverValue(undefined);
  };

  return (
    <div
      className={cn("flex items-center gap-0.5", className, disabled && "cursor-not-allowed opacity-70")}
      onMouseLeave={handleMouseLeave}
    >
      {stars.map((starIdx) => {
        const isActive = (hoverValue || value) >= starIdx;
        return (
          <Star
            key={starIdx}
            className={cn(
              "transition-colors",
              !disabled && "cursor-pointer"
            )}
            style={isActive ? activeStyle : inactiveStyle}
            onClick={() => handleClick(starIdx)}
            onMouseOver={() => handleMouseOver(starIdx)}
            aria-label={`Rate ${starIdx} out of ${count} stars`}
          />
        );
      })}
    </div>
  );
}
