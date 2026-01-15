'use client';

import { Recommendation } from '@/lib/types';
import { StarRating } from './StarRating';
import { BookOpen, Clock, SkipForward, Sparkles } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';

interface RecommendationCardProps {
  recommendation: Recommendation;
  onRate: (bookId: string, rating: number | null) => void;
  onSkip: (bookId: string) => void;
  featured?: boolean;
}

function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
}

export function RecommendationCard({
  recommendation,
  onRate,
  onSkip,
  featured = false,
}: RecommendationCardProps) {
  const { book, score, reasons } = recommendation;

  if (featured) {
    return (
      <div className="bg-card rounded-xl border border-accent/30 overflow-hidden">
        <div className="flex flex-col md:flex-row">
          {/* Cover */}
          <Link href={`/book/${book.id}`} className="md:w-48 flex-shrink-0">
            <div className="aspect-[2/3] md:aspect-auto md:h-full relative bg-background">
              {book.cover_path ? (
                <Image
                  src={book.cover_path}
                  alt={book.title}
                  fill
                  className="object-cover"
                  sizes="(max-width: 768px) 100vw, 192px"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-card min-h-[200px]">
                  <BookOpen className="w-16 h-16 text-muted" />
                </div>
              )}
            </div>
          </Link>

          {/* Details */}
          <div className="flex-1 p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-accent text-sm mb-2">
                  <Sparkles className="w-4 h-4" />
                  <span>Recommended for you</span>
                  <span className="text-muted">({Math.round(score * 100)}% match)</span>
                </div>

                <Link href={`/book/${book.id}`}>
                  <h2 className="text-2xl font-bold hover:text-accent">{book.title}</h2>
                </Link>

                {book.subtitle && (
                  <p className="text-muted mt-1">{book.subtitle}</p>
                )}

                {book.author_name && (
                  <Link
                    href={`/author/${encodeURIComponent(book.author_name)}`}
                    className="text-muted hover:text-accent mt-2 inline-block"
                  >
                    by {book.author_name}
                  </Link>
                )}
              </div>

              <div className="flex flex-col items-end gap-2">
                <StarRating
                  rating={book.rating}
                  onRate={(rating) => onRate(book.id, rating)}
                  size="lg"
                />
                {book.duration > 0 && (
                  <span className="text-sm text-muted flex items-center gap-1">
                    <Clock className="w-4 h-4" />
                    {formatDuration(book.duration)}
                  </span>
                )}
              </div>
            </div>

            {book.series && (
              <p className="text-sm text-muted mt-2">
                {book.series}
                {book.series_sequence && ` #${book.series_sequence}`}
              </p>
            )}

            {/* Reasons */}
            <div className="mt-4 flex flex-wrap gap-2">
              {reasons.map((reason, i) => (
                <span
                  key={i}
                  className="text-xs bg-accent/10 text-accent px-2 py-1 rounded-full"
                >
                  {reason}
                </span>
              ))}
            </div>

            {/* Description preview */}
            {book.description && (
              <p className="text-sm text-muted mt-4 line-clamp-3">
                {book.description}
              </p>
            )}

            {/* Actions */}
            <div className="flex gap-3 mt-6">
              <Link
                href={`/book/${book.id}`}
                className="bg-accent hover:bg-accent-hover text-white px-4 py-2 rounded-lg text-sm font-medium"
              >
                View Details
              </Link>
              <button
                onClick={() => onSkip(book.id)}
                className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm text-muted hover:text-foreground hover:bg-card-hover border border-border"
              >
                <SkipForward className="w-4 h-4" />
                Skip
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Compact card for alternatives
  return (
    <div className="bg-card rounded-lg border border-border overflow-hidden hover:border-accent/30 hover:bg-card-hover group">
      <div className="flex gap-3 p-3">
        <Link href={`/book/${book.id}`} className="flex-shrink-0">
          <div className="w-16 aspect-[2/3] relative bg-background rounded overflow-hidden">
            {book.cover_path ? (
              <Image
                src={book.cover_path}
                alt={book.title}
                fill
                className="object-cover"
                sizes="64px"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-card">
                <BookOpen className="w-6 h-6 text-muted" />
              </div>
            )}
          </div>
        </Link>

        <div className="flex-1 min-w-0">
          <Link href={`/book/${book.id}`}>
            <h4 className="font-medium text-sm line-clamp-1 group-hover:text-accent">
              {book.title}
            </h4>
          </Link>

          {book.author_name && (
            <p className="text-xs text-muted line-clamp-1">{book.author_name}</p>
          )}

          <div className="flex items-center justify-between mt-1">
            <StarRating
              rating={book.rating}
              onRate={(rating) => onRate(book.id, rating)}
              size="sm"
            />
            <span className="text-xs text-muted">{Math.round(score * 100)}%</span>
          </div>

          {reasons.length > 0 && (
            <p className="text-xs text-accent/80 mt-1 line-clamp-1">
              {reasons[0]}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
