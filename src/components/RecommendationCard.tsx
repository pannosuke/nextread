'use client';

import { useState } from 'react';
import { Recommendation } from '@/lib/types';
import { StarRating } from './StarRating';
import { MediaTypeIcons } from './MediaTypeIcons';
import { BookOpen, Clock, SkipForward, Sparkles, CheckCircle, X } from 'lucide-react';
import Link from 'next/link';

interface RecommendationCardProps {
  recommendation: Recommendation;
  onRate: (bookId: string, rating: number | null) => void;
  onSkip: (bookId: string) => void;
  onMarkRead?: (bookId: string) => void;
  featured?: boolean;
}

// Modal for marking as read with required rating
function MarkReadModal({
  bookTitle,
  onConfirm,
  onCancel,
}: {
  bookTitle: string;
  onConfirm: (rating: number) => void;
  onCancel: () => void;
}) {
  const [rating, setRating] = useState<number | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = () => {
    if (!rating) {
      setError('Please rate this book before marking as read');
      return;
    }
    onConfirm(rating);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-card border border-border rounded-xl p-6 max-w-md w-full mx-4 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold">Mark as Read</h3>
          <button
            onClick={onCancel}
            className="p-1 hover:bg-card-hover rounded"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm text-muted mb-4">
          Rate <span className="text-foreground font-medium">{bookTitle}</span> before marking it as read:
        </p>

        <div className="flex justify-center mb-4">
          <StarRating
            rating={rating}
            onRate={(r) => {
              setRating(r ?? undefined);
              setError(null);
            }}
            size="lg"
          />
        </div>

        {error && (
          <p className="text-sm text-red-500 text-center mb-4">{error}</p>
        )}

        <div className="flex gap-3 justify-end">
          <button
            onClick={onCancel}
            className="px-4 py-2 rounded-lg text-sm text-muted hover:text-foreground hover:bg-card-hover border border-border"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm bg-success/10 text-success hover:bg-success/20"
          >
            <CheckCircle className="w-4 h-4" />
            Mark as Read
          </button>
        </div>
      </div>
    </div>
  );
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
  onMarkRead,
  featured = false,
}: RecommendationCardProps) {
  const { book, score, reasons } = recommendation;
  const [showMarkReadModal, setShowMarkReadModal] = useState(false);
  const [isMarking, setIsMarking] = useState(false);

  const handleMarkRead = async (rating: number) => {
    setIsMarking(true);
    try {
      const response = await fetch('/api/books/mark-read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookId: book.id, rating }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to mark as read');
      }

      setShowMarkReadModal(false);
      onMarkRead?.(book.id);
    } catch (err) {
      console.error('Failed to mark as read:', err);
    } finally {
      setIsMarking(false);
    }
  };

  if (featured) {
    return (
      <div className="bg-card rounded-xl border border-accent/30 overflow-hidden">
        <div className="flex flex-col md:flex-row">
          {/* Cover */}
          <Link href={`/book/${book.id}`} className="md:w-48 flex-shrink-0">
            <div className="aspect-[2/3] md:aspect-auto md:h-full relative bg-background">
              {book.cover_path ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={book.cover_path}
                  alt={book.title}
                  className="absolute inset-0 w-full h-full object-cover"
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
                <div className="flex items-center gap-2">
                  <MediaTypeIcons hasAudio={book.has_audio} ebookFormat={book.ebook_format} size="md" />
                  {book.duration > 0 && (
                    <span className="text-sm text-muted flex items-center gap-1">
                      <Clock className="w-4 h-4" />
                      {formatDuration(book.duration)}
                    </span>
                  )}
                </div>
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
                onClick={() => setShowMarkReadModal(true)}
                disabled={isMarking}
                className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm bg-success/10 text-success hover:bg-success/20 disabled:opacity-50"
              >
                <CheckCircle className="w-4 h-4" />
                {isMarking ? 'Marking...' : 'Mark Read'}
              </button>
              <button
                onClick={() => onSkip(book.id)}
                className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm text-muted hover:text-foreground hover:bg-card-hover border border-border"
              >
                <SkipForward className="w-4 h-4" />
                Skip
              </button>
            </div>

            {showMarkReadModal && (
              <MarkReadModal
                bookTitle={book.title}
                onConfirm={handleMarkRead}
                onCancel={() => setShowMarkReadModal(false)}
              />
            )}
          </div>
        </div>
      </div>
    );
  }

  // Compact card for alternatives
  return (
    <>
      <div className="bg-card rounded-lg border border-border overflow-hidden hover:border-accent/30 hover:bg-card-hover group">
        <div className="flex gap-3 p-3">
          <Link href={`/book/${book.id}`} className="flex-shrink-0">
            <div className="w-16 aspect-[2/3] relative bg-background rounded overflow-hidden">
              {book.cover_path ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={book.cover_path}
                  alt={book.title}
                  className="absolute inset-0 w-full h-full object-cover"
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

            <div className="flex items-center gap-2">
              {book.author_name && (
                <p className="text-xs text-muted line-clamp-1">{book.author_name}</p>
              )}
              <MediaTypeIcons hasAudio={book.has_audio} ebookFormat={book.ebook_format} size="sm" />
            </div>

            <div className="flex items-center justify-between mt-1">
              <StarRating
                rating={book.rating}
                onRate={(rating) => onRate(book.id, rating)}
                size="sm"
              />
              <span className="text-xs text-muted">{Math.round(score * 100)}%</span>
            </div>

            <div className="flex items-center gap-2 mt-2">
              <button
                onClick={() => setShowMarkReadModal(true)}
                disabled={isMarking}
                className="flex items-center gap-1 px-2 py-1 rounded text-xs bg-success/10 text-success hover:bg-success/20 disabled:opacity-50"
              >
                <CheckCircle className="w-3 h-3" />
                {isMarking ? '...' : 'Read'}
              </button>
              {reasons.length > 0 && (
                <p className="text-xs text-accent/80 line-clamp-1 flex-1">
                  {reasons[0]}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {showMarkReadModal && (
        <MarkReadModal
          bookTitle={book.title}
          onConfirm={handleMarkRead}
          onCancel={() => setShowMarkReadModal(false)}
        />
      )}
    </>
  );
}
