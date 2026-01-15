'use client';

import { Book } from '@/lib/types';
import { StarRating } from './StarRating';
import { CheckCircle, Clock, BookOpen } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';

interface BookCardProps {
  book: Book;
  onRate: (bookId: string, rating: number | null) => void;
}

function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
}

export function BookCard({ book, onRate }: BookCardProps) {
  return (
    <div className="bg-card rounded-lg overflow-hidden border border-border hover:border-accent/50 hover:bg-card-hover group">
      <Link href={`/book/${book.id}`}>
        <div className="aspect-[2/3] relative bg-background">
          {book.cover_path ? (
            <Image
              src={book.cover_path}
              alt={book.title}
              fill
              className="object-cover"
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-card">
              <BookOpen className="w-12 h-12 text-muted" />
            </div>
          )}
          {/* Progress bar overlay */}
          {book.progress > 0 && !book.is_finished && (
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-background/80">
              <div
                className="h-full bg-accent"
                style={{ width: `${book.progress * 100}%` }}
              />
            </div>
          )}
          {/* Finished badge */}
          {book.is_finished && (
            <div className="absolute top-2 right-2 bg-success rounded-full p-1">
              <CheckCircle className="w-4 h-4 text-white" />
            </div>
          )}
        </div>
      </Link>

      <div className="p-3">
        <Link href={`/book/${book.id}`}>
          <h3 className="font-medium text-sm line-clamp-2 group-hover:text-accent">
            {book.title}
          </h3>
        </Link>

        {book.author_name && (
          <Link
            href={`/author/${encodeURIComponent(book.author_name)}`}
            className="text-xs text-muted hover:text-accent line-clamp-1 mt-1"
          >
            {book.author_name}
          </Link>
        )}

        {book.series && (
          <p className="text-xs text-muted/70 line-clamp-1 mt-0.5">
            {book.series}
            {book.series_sequence && ` #${book.series_sequence}`}
          </p>
        )}

        <div className="flex items-center justify-between mt-2">
          <StarRating
            rating={book.rating}
            onRate={(rating) => onRate(book.id, rating)}
            size="sm"
          />
          {book.duration > 0 && (
            <span className="text-xs text-muted flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {formatDuration(book.duration)}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
