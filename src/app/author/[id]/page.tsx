'use client';

import { useState, useEffect, use } from 'react';
import { Book, Author } from '@/lib/types';
import { StarRating } from '@/components/StarRating';
import { BookGrid } from '@/components/BookGrid';
import { User, ChevronLeft, BookOpen } from 'lucide-react';
import Link from 'next/link';

export default function AuthorDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const [author, setAuthor] = useState<Author | null>(null);
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchAuthor() {
      try {
        const response = await fetch(`/api/authors/${resolvedParams.id}`);
        if (!response.ok) throw new Error('Failed to fetch author');
        const data = await response.json();
        setAuthor(data.author);
        setBooks(data.books);
      } catch (err) {
        console.error('Failed to fetch author:', err);
      } finally {
        setLoading(false);
      }
    }
    fetchAuthor();
  }, [resolvedParams.id]);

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

  const handleRateBook = async (bookId: string, rating: number | null) => {
    try {
      await fetch(`/api/ratings/book/${bookId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rating }),
      });
      setBooks(books.map(b =>
        b.id === bookId ? { ...b, rating: rating ?? undefined } : b
      ));
    } catch (err) {
      console.error('Failed to rate book:', err);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!author) {
    return (
      <div className="text-center py-12">
        <p className="text-muted">Author not found</p>
        <Link href="/authors" className="text-accent hover:underline mt-4 inline-block">
          Back to Authors
        </Link>
      </div>
    );
  }

  const finishedCount = books.filter(b => b.is_finished).length;
  const unfinishedCount = books.length - finishedCount;

  return (
    <div className="space-y-6">
      {/* Back button */}
      <Link
        href="/authors"
        className="inline-flex items-center gap-2 text-muted hover:text-foreground"
      >
        <ChevronLeft className="w-4 h-4" />
        Back to Authors
      </Link>

      {/* Author header */}
      <div className="bg-card rounded-xl border border-border p-6">
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
          {/* Avatar */}
          <div className="w-24 h-24 rounded-full bg-background flex items-center justify-center flex-shrink-0">
            {author.image_path ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={author.image_path}
                alt={author.name}
                className="w-full h-full rounded-full object-cover"
              />
            ) : (
              <User className="w-12 h-12 text-muted" />
            )}
          </div>

          {/* Info */}
          <div className="flex-1 text-center sm:text-left">
            <h1 className="text-2xl font-bold">{author.name}</h1>

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4 mt-2 text-sm text-muted">
              <span className="flex items-center gap-1">
                <BookOpen className="w-4 h-4" />
                {books.length} book{books.length !== 1 ? 's' : ''} in library
              </span>
              <span>{finishedCount} finished</span>
              <span>{unfinishedCount} unread</span>
            </div>

            <div className="flex items-center justify-center sm:justify-start gap-3 mt-4">
              <span className="text-sm text-muted">Your rating:</span>
              <StarRating
                rating={author.rating}
                onRate={handleRateAuthor}
                size="lg"
              />
            </div>

            {author.description && (
              <p className="text-muted mt-4 max-w-2xl">{author.description}</p>
            )}
          </div>
        </div>
      </div>

      {/* Books */}
      <div>
        <h2 className="text-xl font-semibold mb-4">Books by {author.name}</h2>
        <BookGrid books={books} onRate={handleRateBook} />
      </div>
    </div>
  );
}
