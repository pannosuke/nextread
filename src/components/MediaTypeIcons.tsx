'use client';

import { Headphones, BookText } from 'lucide-react';

interface MediaTypeIconsProps {
  hasAudio: boolean;
  ebookFormat?: string;
  size?: 'sm' | 'md';
  className?: string;
}

export function MediaTypeIcons({
  hasAudio,
  ebookFormat,
  size = 'sm',
  className = '',
}: MediaTypeIconsProps) {
  const iconSize = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';

  if (!hasAudio && !ebookFormat) {
    return null;
  }

  return (
    <div className={`flex items-center gap-1 ${className}`}>
      {hasAudio && (
        <span title="Audiobook available" className="text-accent">
          <Headphones className={iconSize} />
        </span>
      )}
      {ebookFormat && (
        <span title={`${ebookFormat.toUpperCase()} available`} className="text-emerald-500">
          <BookText className={iconSize} />
        </span>
      )}
    </div>
  );
}
