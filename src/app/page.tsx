'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { RecommendationCard } from '@/components/RecommendationCard';
import { CurrentlyReading } from '@/components/CurrentlyReading';
import { RecommendationResponse, Stats } from '@/lib/types';
import { Sparkles, BookOpen, Star, Users, RefreshCw, Trash2 } from 'lucide-react';

export default function HomePage() {
  const [recommendation, setRecommendation] = useState<RecommendationResponse | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentlyReadingKey, setCurrentlyReadingKey] = useState(0);

  const fetchRecommendations = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/recommendations?limit=5');
      if (!response.ok) throw new Error('Failed to fetch recommendations');
      const data = await response.json();
      setRecommendation(data);
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchStats = useCallback(async () => {
    try {
      const response = await fetch('/api/books?filter=all');
      if (!response.ok) throw new Error('Failed to fetch stats');
      const data = await response.json();
      setStats(data.stats);
    } catch (err) {
      console.error('Failed to fetch stats:', err);
    }
  }, []);

  useEffect(() => {
    fetchRecommendations();
    fetchStats();
  }, [fetchRecommendations, fetchStats]);

  const handleRate = async (bookId: string, rating: number | null) => {
    try {
      await fetch(`/api/ratings/book/${bookId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rating }),
      });
      // Refresh recommendations since ratings affect them
      fetchRecommendations();
      fetchStats();
    } catch (err) {
      console.error('Failed to rate book:', err);
    }
  };

  const handleSkip = async (bookId: string) => {
    try {
      await fetch('/api/recommendations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'skip', bookId }),
      });
      fetchRecommendations();
    } catch (err) {
      console.error('Failed to skip book:', err);
    }
  };

  const handleClearSkipped = async () => {
    try {
      await fetch('/api/recommendations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'clearSkipped' }),
      });
      fetchRecommendations();
    } catch (err) {
      console.error('Failed to clear skipped books:', err);
    }
  };

  const handleMarkRead = () => {
    // Refresh everything after marking a book as read
    fetchRecommendations();
    fetchStats();
    setCurrentlyReadingKey(k => k + 1);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <RefreshCw className="w-8 h-8 animate-spin text-accent" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <p className="text-red-500 mb-4">{error}</p>
        <button
          onClick={fetchRecommendations}
          className="bg-accent hover:bg-accent-hover text-white px-4 py-2 rounded-lg"
        >
          Try Again
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Currently Reading */}
      <CurrentlyReading
        key={currentlyReadingKey}
        onUpdate={() => {
          fetchRecommendations();
          fetchStats();
        }}
      />

      {/* Stats Bar */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-card rounded-lg p-4 border border-border">
            <div className="flex items-center gap-3">
              <BookOpen className="w-8 h-8 text-accent" />
              <div>
                <p className="text-2xl font-bold">{stats.unfinishedBooks}</p>
                <p className="text-sm text-muted">Unread Books</p>
              </div>
            </div>
          </div>
          <div className="bg-card rounded-lg p-4 border border-border">
            <div className="flex items-center gap-3">
              <Star className="w-8 h-8 text-star" />
              <div>
                <p className="text-2xl font-bold">{stats.finishedBooks}</p>
                <p className="text-sm text-muted">Finished</p>
              </div>
            </div>
          </div>
          <div className="bg-card rounded-lg p-4 border border-border">
            <div className="flex items-center gap-3">
              <Sparkles className="w-8 h-8 text-accent" />
              <div>
                <p className="text-2xl font-bold">{stats.ratedBooks}</p>
                <p className="text-sm text-muted">Books Rated</p>
              </div>
            </div>
          </div>
          <div className="bg-card rounded-lg p-4 border border-border">
            <div className="flex items-center gap-3">
              <Users className="w-8 h-8 text-accent" />
              <div>
                <p className="text-2xl font-bold">{stats.ratedAuthors}</p>
                <p className="text-sm text-muted">Authors Rated</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Recommendation */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-accent" />
            What&apos;s Next?
          </h1>
          <button
            onClick={handleClearSkipped}
            className="flex items-center gap-2 text-sm text-muted hover:text-foreground"
            title="Clear all skipped books"
          >
            <Trash2 className="w-4 h-4" />
            Clear Skipped
          </button>
        </div>

        {recommendation?.recommendation ? (
          <RecommendationCard
            recommendation={recommendation.recommendation}
            onRate={handleRate}
            onSkip={handleSkip}
            onMarkRead={handleMarkRead}
            featured
          />
        ) : (
          <div className="bg-card rounded-xl border border-border p-8 text-center">
            <BookOpen className="w-16 h-16 mx-auto text-muted mb-4" />
            <h2 className="text-xl font-semibold mb-2">No Recommendations</h2>
            <p className="text-muted mb-4">
              {recommendation?.message || 'Sync your library to get started!'}
            </p>
          </div>
        )}
      </section>

      {/* Alternatives */}
      {recommendation?.alternatives && recommendation.alternatives.length > 0 && (
        <section>
          <h2 className="text-lg font-semibold mb-4 text-muted">Other Suggestions</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {recommendation.alternatives.map((alt) => (
              <RecommendationCard
                key={alt.book.id}
                recommendation={alt}
                onRate={handleRate}
                onSkip={handleSkip}
                onMarkRead={handleMarkRead}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
