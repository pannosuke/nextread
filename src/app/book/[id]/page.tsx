'use client';

import { useState, useEffect, use } from 'react';
import { Book, Author } from '@/lib/types';
import { StarRating } from '@/components/StarRating';
import { MediaTypeIcons } from '@/components/MediaTypeIcons';
import { BookOpen, Clock, User, ChevronLeft, CheckCircle, Tag } from 'lucide-react';
import Link from 'next/link';

function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) {
    return `${hours} hr ${minutes} min`;
  }
  return `${minutes} min`;
}

export default function BookDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const [book, setBook] = useState<Book | null>(null);
  const [author, setAuthor] = useState<Author | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchBook() {
      try {
        const response = await fetch(`/api/books/${resolvedParams.id}`);
        if (!response.ok) throw new Error('Failed to fetch book');
        const data = await response.json();
        setBook(data);

        // Fetch author if exists
        if (data.author_name) {
          const authorResponse = await fetch(`/api/authors/${encodeURIComponent(data.author_name)}`);
          if (authorResponse.ok) {
            const authorData = await authorResponse.json();
            setAuthor(authorData.author);
          }
        }
      } catch (err) {
        console.error('Failed to fetch book:', err);
      } finally {
        setLoading(false);
      }
    }
    fetchBook();
  }, [resolvedParams.id]);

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

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!book) {
    return (
      <div className="text-center py-12">
        <p className="text-muted">Book not found</p>
        <Link href="/library" className="text-accent hover:underline mt-4 inline-block">
          Back to Library
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Back button */}
      <Link
        href="/library"
        className="inline-flex items-center gap-2 text-muted hover:text-foreground"
      >
        <ChevronLeft className="w-4 h-4" />
        Back to Library
      </Link>

      {/* Main content */}
      <div className="flex flex-col md:flex-row gap-8">
        {/* Cover */}
        <div className="flex-shrink-0">
          <div className="w-48 md:w-64 aspect-[2/3] relative bg-card rounded-lg overflow-hidden border border-border mx-auto md:mx-0">
            {book.cover_path ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={book.cover_path}
                alt={book.title}
                className="absolute inset-0 w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <BookOpen className="w-16 h-16 text-muted" />
              </div>
            )}
            {/* Progress overlay */}
            {book.progress > 0 && !book.is_finished && (
              <div className="absolute bottom-0 left-0 right-0 h-2 bg-background/80">
                <div
                  className="h-full bg-accent"
                  style={{ width: `${book.progress * 100}%` }}
                />
              </div>
            )}
          </div>
        </div>

        {/* Details */}
        <div className="flex-1 space-y-4">
          {/* Title and status */}
          <div>
            <div className="flex items-start gap-3">
              <h1 className="text-3xl font-bold">{book.title}</h1>
              {book.is_finished && (
                <span className="bg-success/20 text-success px-2 py-1 rounded-full text-xs font-medium flex items-center gap-1">
                  <CheckCircle className="w-3 h-3" />
                  Finished
                </span>
              )}
            </div>
            {book.subtitle && (
              <p className="text-lg text-muted mt-1">{book.subtitle}</p>
            )}
          </div>

          {/* Author */}
          {book.author_name && (
            <div className="flex items-center gap-4 p-4 bg-card rounded-lg border border-border">
              <div className="w-12 h-12 rounded-full bg-background flex items-center justify-center flex-shrink-0">
                <User className="w-6 h-6 text-muted" />
              </div>
              <div className="flex-1">
                <Link
                  href={`/author/${encodeURIComponent(book.author_name)}`}
                  className="font-medium hover:text-accent"
                >
                  {book.author_name}
                </Link>
                {author && (
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-sm text-muted">Author rating:</span>
                    <StarRating
                      rating={author.rating}
                      onRate={handleRateAuthor}
                      size="sm"
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Book Rating */}
          <div className="flex items-center gap-4">
            <span className="text-sm text-muted">Your rating:</span>
            <StarRating
              rating={book.rating}
              onRate={handleRateBook}
              size="lg"
            />
          </div>

          {/* Meta info */}
          <div className="flex flex-wrap gap-4 text-sm">
            {(book.has_audio || book.ebook_format) && (
              <MediaTypeIcons
                hasAudio={book.has_audio}
                ebookFormat={book.ebook_format}
                size="md"
              />
            )}
            {book.duration > 0 && (
              <div className="flex items-center gap-2 text-muted">
                <Clock className="w-4 h-4" />
                <span>{formatDuration(book.duration)}</span>
              </div>
            )}
            {book.series && (
              <div className="flex items-center gap-2 text-muted">
                <BookOpen className="w-4 h-4" />
                <span>
                  {book.series}
                  {book.series_sequence && ` #${book.series_sequence}`}
                </span>
              </div>
            )}
            {book.narrator && (
              <div className="flex items-center gap-2 text-muted">
                <User className="w-4 h-4" />
                <span>Narrated by {book.narrator}</span>
              </div>
            )}
          </div>

          {/* Progress */}
          {book.progress > 0 && !book.is_finished && (
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted">Progress</span>
                <span>{Math.round(book.progress * 100)}%</span>
              </div>
              <div className="h-2 bg-card rounded-full overflow-hidden">
                <div
                  className="h-full bg-accent"
                  style={{ width: `${book.progress * 100}%` }}
                />
              </div>
            </div>
          )}

          {/* Genres and Tags */}
          {(book.genres.length > 0 || book.tags.length > 0) && (
            <div className="flex flex-wrap gap-2">
              {book.genres.map((genre) => (
                <span
                  key={genre}
                  className="px-3 py-1 bg-accent/10 text-accent rounded-full text-sm"
                >
                  {genre}
                </span>
              ))}
              {book.tags.map((tag) => (
                <span
                  key={tag}
                  className="px-3 py-1 bg-card border border-border rounded-full text-sm text-muted flex items-center gap-1"
                >
                  <Tag className="w-3 h-3" />
                  {tag}
                </span>
              ))}
            </div>
          )}

          {/* Description */}
          {book.description && (
            <div className="prose prose-invert max-w-none">
              <h3 className="text-lg font-semibold mb-2">Description</h3>
              <p className="text-muted whitespace-pre-wrap">{book.description}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
