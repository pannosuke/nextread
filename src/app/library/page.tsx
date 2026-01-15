'use client';

import { useState, useEffect, useCallback } from 'react';
import { BookGrid } from '@/components/BookGrid';
import { Book, Stats } from '@/lib/types';
import { Search, Filter, RefreshCw } from 'lucide-react';

type FilterType = 'all' | 'unread' | 'finished';
type SortType = 'title' | 'author' | 'rating' | 'progress' | 'date_added';

export default function LibraryPage() {
  const [books, setBooks] = useState<Book[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterType>('all');
  const [sortBy, setSortBy] = useState<SortType>('title');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [search, setSearch] = useState('');

  const fetchBooks = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        filter,
        sortBy,
        sortOrder,
        ...(search && { search }),
      });
      const response = await fetch(`/api/books?${params}`);
      if (!response.ok) throw new Error('Failed to fetch books');
      const data = await response.json();
      setBooks(data.books);
      setStats(data.stats);
    } catch (err) {
      console.error('Failed to fetch books:', err);
    } finally {
      setLoading(false);
    }
  }, [filter, sortBy, sortOrder, search]);

  useEffect(() => {
    fetchBooks();
  }, [fetchBooks]);

  const handleRate = async (bookId: string, rating: number | null) => {
    try {
      await fetch(`/api/ratings/book/${bookId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rating }),
      });
      // Update local state optimistically
      setBooks(books.map(b =>
        b.id === bookId ? { ...b, rating: rating ?? undefined } : b
      ));
    } catch (err) {
      console.error('Failed to rate book:', err);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Library</h1>
          {stats && (
            <p className="text-muted text-sm">
              {stats.totalBooks} books ({stats.finishedBooks} finished, {stats.unfinishedBooks} unread)
            </p>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
          <input
            type="text"
            placeholder="Search books, authors, series..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-card border border-border rounded-lg focus:outline-none focus:border-accent text-sm"
          />
        </div>

        {/* Filter buttons */}
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-muted" />
          {(['all', 'unread', 'finished'] as FilterType[]).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-lg text-sm capitalize ${
                filter === f
                  ? 'bg-accent text-white'
                  : 'bg-card border border-border hover:bg-card-hover'
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        {/* Sort */}
        <div className="flex items-center gap-2">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortType)}
            className="px-3 py-1.5 bg-card border border-border rounded-lg text-sm focus:outline-none focus:border-accent"
          >
            <option value="title">Title</option>
            <option value="author">Author</option>
            <option value="rating">Rating</option>
            <option value="progress">Progress</option>
            <option value="date_added">Date Added</option>
          </select>
          <button
            onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
            className="px-3 py-1.5 bg-card border border-border rounded-lg text-sm hover:bg-card-hover"
          >
            {sortOrder === 'asc' ? '↑' : '↓'}
          </button>
        </div>
      </div>

      {/* Book Grid */}
      {loading ? (
        <div className="flex items-center justify-center min-h-[400px]">
          <RefreshCw className="w-8 h-8 animate-spin text-accent" />
        </div>
      ) : (
        <BookGrid books={books} onRate={handleRate} />
      )}
    </div>
  );
}
