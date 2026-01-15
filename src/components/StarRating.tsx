'use client';

import { Star, StarHalf } from 'lucide-react';
import { useState, useRef } from 'react';

interface StarRatingProps {
  rating?: number;
  onRate: (rating: number | null) => void;
  size?: 'sm' | 'md' | 'lg';
  readonly?: boolean;
}

const sizeClasses = {
  sm: 'w-4 h-4',
  md: 'w-5 h-5',
  lg: 'w-6 h-6',
};

export function StarRating({ rating, onRate, size = 'md', readonly = false }: StarRatingProps) {
  const [hoverRating, setHoverRating] = useState<number | null>(null);

  const displayRating = hoverRating ?? rating ?? 0;

  const getHalfStarValue = (star: number, event: React.MouseEvent<HTMLButtonElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const isLeftHalf = x < rect.width / 2;
    return isLeftHalf ? star - 0.5 : star;
  };

  const handleClick = (star: number, event: React.MouseEvent<HTMLButtonElement>) => {
    if (readonly) return;
    const value = getHalfStarValue(star, event);
    // Clicking the same rating clears it
    if (value === rating) {
      onRate(null);
    } else {
      onRate(value);
    }
  };

  const handleMouseMove = (star: number, event: React.MouseEvent<HTMLButtonElement>) => {
    if (readonly) return;
    const value = getHalfStarValue(star, event);
    setHoverRating(value);
  };

  const getStarFill = (star: number): 'full' | 'half' | 'empty' => {
    if (displayRating >= star) return 'full';
    if (displayRating >= star - 0.5) return 'half';
    return 'empty';
  };

  return (
    <div
      className="flex gap-0.5"
      onMouseLeave={() => !readonly && setHoverRating(null)}
    >
      {[1, 2, 3, 4, 5].map((star) => {
        const fill = getStarFill(star);
        return (
          <button
            key={star}
            type="button"
            onClick={(e) => handleClick(star, e)}
            onMouseMove={(e) => handleMouseMove(star, e)}
            disabled={readonly}
            className={`${readonly ? 'cursor-default' : 'cursor-pointer hover:scale-110'} transition-transform relative`}
            aria-label={`Rate ${star} stars`}
          >
            {fill === 'half' ? (
              <div className="relative">
                <Star className={`${sizeClasses[size]} fill-transparent text-star-empty`} />
                <div className="absolute inset-0 overflow-hidden w-1/2">
                  <Star className={`${sizeClasses[size]} fill-star text-star`} />
                </div>
              </div>
            ) : (
              <Star
                className={`${sizeClasses[size]} ${
                  fill === 'full'
                    ? 'fill-star text-star'
                    : 'fill-transparent text-star-empty'
                }`}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
