'use client';

import { useState, useEffect, useCallback } from 'react';
import { Book, Author } from '@/lib/types';
import { StarRating } from './StarRating';
import { MediaTypeIcons } from './MediaTypeIcons';
import { BookOpen, Clock, User, CheckCircle, Headphones, ChevronRight, Shuffle } from 'lucide-react';
import Link from 'next/link';

interface CurrentlyReadingProps {
  onUpdate?: () => void;
}

function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
}

function formatProgress(progress: number, duration: number): string {
  const remaining = duration * (1 - progress);
  return formatDuration(remaining);
}

// Mini book card for the sidebar recommendations
function MiniBookCard({ book, label, icon: Icon }: { book: Book; label: string; icon: React.ElementType }) {
  return (
    <Link href={`/book/${book.id}`} className="block group">
      <div className="flex flex-col items-center text-center">
        <div className="w-full aspect-[2/3] relative bg-background rounded-lg overflow-hidden border border-border group-hover:border-accent/50 transition-colors">
          {book.cover_path ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={book.cover_path}
              alt={book.title}
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-card">
              <BookOpen className="w-8 h-8 text-muted" />
            </div>
          )}
        </div>
        <div className="mt-2 w-full">
          <div className="flex items-center justify-center gap-1 text-xs text-accent mb-1">
            <Icon className="w-3 h-3" />
            <span>{label}</span>
          </div>
          <h4 className="text-sm font-medium line-clamp-2 group-hover:text-accent transition-colors">
            {book.title}
          </h4>
        </div>
      </div>
    </Link>
  );
}

export function CurrentlyReading({ onUpdate }: CurrentlyReadingProps) {
  const [book, setBook] = useState<Book | null>(null);
  const [author, setAuthor] = useState<Author | null>(null);
  const [nextInSeries, setNextInSeries] = useState<Book | null>(null);
  const [upNext, setUpNext] = useState<Book | null>(null);
  const [orTryThis, setOrTryThis] = useState<Book | null>(null);
  const [loading, setLoading] = useState(true);
  const [marking, setMarking] = useState(false);

  const fetchCurrentlyReading = useCallback(async () => {
    try {
      const response = await fetch('/api/books/currently-reading');
      if (!response.ok) throw new Error('Failed to fetch');
      const data = await response.json();
      setBook(data.book);
      setAuthor(data.author);
      setNextInSeries(data.nextInSeries);
      setUpNext(data.upNext);
      setOrTryThis(data.orTryThis);
    } catch (err) {
      console.error('Failed to fetch currently reading:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCurrentlyReading();
  }, [fetchCurrentlyReading]);

  const handleRateBook = async (rating: number | null) => {
    if (!book) return;
    try {
      await fetch(`/api/ratings/book/${book.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rating }),
      });
      setBook({ ...book, rating: rating ?? undefined });
    } catch (err) {
      console.error('Failed to rate book:', err);
    }
  };

  const handleRateAuthor = async (rating: number | null) => {
    if (!author) return;
    try {
      await fetch(`/api/ratings/author/${author.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rating }),
      });
      setAuthor({ ...author, rating: rating ?? undefined });
    } catch (err) {
      console.error('Failed to rate author:', err);
    }
  };

  const handleMarkAsRead = async () => {
    if (!book || marking) return;
    setMarking(true);
    try {
      await fetch('/api/books/currently-reading', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'markFinished', bookId: book.id }),
      });
      // Refresh the currently reading
      await fetchCurrentlyReading();
      onUpdate?.();
    } catch (err) {
      console.error('Failed to mark as read:', err);
    } finally {
      setMarking(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-card rounded-xl border border-border p-6">
        <div className="flex items-center gap-3 text-muted">
          <Headphones className="w-5 h-5 animate-pulse" />
          <span>Loading...</span>
        </div>
      </div>
    );
  }

  if (!book) {
    return null; // Don't show section if nothing is being read
  }

  const progressPercent = Math.round(book.progress * 100);

  return (
    <div className="bg-card rounded-xl border border-accent/20 overflow-hidden">
      <div className="flex flex-col lg:flex-row">
        {/* Main Currently Listening section - 70% */}
        <div className="flex-[7] flex flex-col sm:flex-row border-b lg:border-b-0 lg:border-r border-border">
          {/* Cover */}
          <Link href={`/book/${book.id}`} className="flex-shrink-0 p-4 sm:p-4">
            <div className="w-24 sm:w-28 aspect-[2/3] relative bg-background rounded-lg overflow-hidden">
              {book.cover_path ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={book.cover_path}
                  alt={book.title}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-card">
                  <BookOpen className="w-10 h-10 text-muted" />
                </div>
              )}
            </div>
          </Link>

          {/* Details */}
          <div className="flex-1 p-4 sm:py-4 sm:pr-4 sm:pl-0">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 text-accent text-sm mb-1">
                  <Headphones className="w-4 h-4" />
                  <span>Currently Listening</span>
                  <MediaTypeIcons hasAudio={book.has_audio} ebookFormat={book.ebook_format} size="sm" />
                </div>

                <Link href={`/book/${book.id}`}>
                  <h3 className="text-lg font-bold hover:text-accent line-clamp-1">{book.title}</h3>
                </Link>

                {book.series && (
                  <p className="text-sm text-muted">
                    {book.series}
                    {book.series_sequence && ` #${book.series_sequence}`}
                  </p>
                )}

                {book.author_name && (
                  <Link
                    href={`/author/${encodeURIComponent(book.author_name)}`}
                    className="text-sm text-muted hover:text-accent inline-flex items-center gap-1 mt-1"
                  >
                    <User className="w-3 h-3" />
                    {book.author_name}
                  </Link>
                )}
              </div>
            </div>

            {/* Progress bar */}
            <div className="mt-3 space-y-1">
              <div className="flex justify-between text-sm">
                <span className="text-muted">{progressPercent}% complete</span>
                <span className="text-muted flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {formatProgress(book.progress, book.duration)} remaining
                </span>
              </div>
              <div className="h-2 bg-background rounded-full overflow-hidden">
                <div
                  className="h-full bg-accent transition-all"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            {/* Ratings and actions */}
            <div className="mt-4 flex flex-wrap items-center gap-4">
              {/* Book rating */}
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted">Book:</span>
                <StarRating
                  rating={book.rating}
                  onRate={handleRateBook}
                  size="sm"
                />
              </div>

              {/* Author rating */}
              {author && (
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted">Author:</span>
                  <StarRating
                    rating={author.rating}
                    onRate={handleRateAuthor}
                    size="sm"
                  />
                </div>
              )}

              {/* Mark as read button */}
              <button
                onClick={handleMarkAsRead}
                disabled={marking}
                className="ml-auto flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm bg-success/10 text-success hover:bg-success/20 disabled:opacity-50"
              >
                <CheckCircle className="w-4 h-4" />
                {marking ? 'Marking...' : 'Mark as Read'}
              </button>
            </div>
          </div>
        </div>

        {/* Sidebar recommendations - 30% (15% + 15%), always side by side */}
        <div className="flex-[3] flex flex-row">
          {/* Up Next: Next in series OR similar book */}
          {upNext && (
            <div className="flex-1 p-4 border-r border-border">
              <MiniBookCard
                book={upNext}
                label={nextInSeries && upNext.id === nextInSeries.id ? "Next in Series" : "Up Next"}
                icon={ChevronRight}
              />
            </div>
          )}

          {/* Or Try This: Something different */}
          {orTryThis && (
            <div className="flex-1 p-4">
              <MiniBookCard
                book={orTryThis}
                label="Or Try This"
                icon={Shuffle}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
