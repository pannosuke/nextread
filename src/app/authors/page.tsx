'use client';

import { useState, useEffect, useCallback } from 'react';
import { Author } from '@/lib/types';
import { StarRating } from '@/components/StarRating';
import { Search, RefreshCw, User, BookOpen, CheckCircle } from 'lucide-react';
import Link from 'next/link';

type SortType = 'name' | 'rating' | 'book_count' | 'finished_count';

export default function AuthorsPage() {
  const [authors, setAuthors] = useState<Author[]>([]);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState<SortType>('name');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [search, setSearch] = useState('');

  const fetchAuthors = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        sortBy,
        sortOrder,
        ...(search && { search }),
      });
      const response = await fetch(`/api/authors?${params}`);
      if (!response.ok) throw new Error('Failed to fetch authors');
      const data = await response.json();
      setAuthors(data.authors);
    } catch (err) {
      console.error('Failed to fetch authors:', err);
    } finally {
      setLoading(false);
    }
  }, [sortBy, sortOrder, search]);

  useEffect(() => {
    fetchAuthors();
  }, [fetchAuthors]);

  const handleRate = async (authorId: string, rating: number | null) => {
    try {
      await fetch(`/api/ratings/author/${authorId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rating }),
      });
      // Update local state optimistically
      setAuthors(authors.map(a =>
        a.id === authorId ? { ...a, rating: rating ?? undefined } : a
      ));
    } catch (err) {
      console.error('Failed to rate author:', err);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold">Authors</h1>
        <p className="text-muted text-sm">{authors.length} authors in your library</p>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
          <input
            type="text"
            placeholder="Search authors..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-card border border-border rounded-lg focus:outline-none focus:border-accent text-sm"
          />
        </div>

        {/* Sort */}
        <div className="flex items-center gap-2">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortType)}
            className="px-3 py-1.5 bg-card border border-border rounded-lg text-sm focus:outline-none focus:border-accent"
          >
            <option value="name">Name</option>
            <option value="rating">Rating</option>
            <option value="book_count">Book Count</option>
            <option value="finished_count">Books Read</option>
          </select>
          <button
            onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
            className="px-3 py-1.5 bg-card border border-border rounded-lg text-sm hover:bg-card-hover"
          >
            {sortOrder === 'asc' ? '↑' : '↓'}
          </button>
        </div>
      </div>

      {/* Author List */}
      {loading ? (
        <div className="flex items-center justify-center min-h-[400px]">
          <RefreshCw className="w-8 h-8 animate-spin text-accent" />
        </div>
      ) : authors.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-muted">No authors found</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {authors.map((author) => (
            <div
              key={author.id}
              className="bg-card rounded-lg border border-border p-4 hover:border-accent/30 hover:bg-card-hover"
            >
              <div className="flex items-start gap-4">
                <div className="w-16 h-16 rounded-full bg-background flex items-center justify-center flex-shrink-0">
                  {author.image_path ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={author.image_path}
                      alt={author.name}
                      className="w-full h-full rounded-full object-cover"
                    />
                  ) : (
                    <User className="w-8 h-8 text-muted" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <Link
                    href={`/author/${encodeURIComponent(author.name)}`}
                    className="font-medium hover:text-accent line-clamp-1"
                  >
                    {author.name}
                  </Link>

                  <div className="flex items-center gap-3 mt-1 text-sm text-muted">
                    <span className="flex items-center gap-1">
                      <BookOpen className="w-4 h-4" />
                      {author.book_count}
                    </span>
                    {(author.finished_count ?? 0) > 0 && (
                      <span className="flex items-center gap-1 text-success">
                        <CheckCircle className="w-4 h-4" />
                        {author.finished_count} read
                      </span>
                    )}
                  </div>

                  {author.last_read_title && (
                    <p className="text-xs text-muted mt-1 line-clamp-1">
                      Last read: {author.last_read_title}
                    </p>
                  )}

                  <div className="mt-2">
                    <StarRating
                      rating={author.rating}
                      onRate={(rating) => handleRate(author.id, rating)}
                      size="sm"
                    />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
