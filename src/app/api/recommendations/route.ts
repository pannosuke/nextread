import { NextRequest, NextResponse } from 'next/server';
import { getAllBooks, getAllAuthors, getSkippedBookIds, skipBook, clearSkippedBooks } from '@/lib/db';

interface ScoredBook {
  book: ReturnType<typeof getAllBooks>[0];
  score: number;
  reasons: string[];
}

// Recommendation algorithm weights
const WEIGHTS = {
  AUTHOR_RATING: 0.35,
  BOOK_RATING: 0.25,
  GENRE_MATCH: 0.20,
  SERIES_PRIORITY: 0.15,
  RECENCY: 0.05,
};

function calculateGenrePreferences(books: ReturnType<typeof getAllBooks>): Map<string, number> {
  const genreCounts = new Map<string, number>();
  const ratedBooks = books.filter(b => b.rating && b.rating >= 4);

  for (const book of ratedBooks) {
    for (const genre of book.genres) {
      genreCounts.set(genre, (genreCounts.get(genre) || 0) + 1);
    }
  }

  // Normalize to 0-1
  const maxCount = Math.max(...genreCounts.values(), 1);
  const normalized = new Map<string, number>();
  for (const [genre, count] of genreCounts) {
    normalized.set(genre, count / maxCount);
  }

  return normalized;
}

function scoreBook(
  book: ReturnType<typeof getAllBooks>[0],
  authorRatings: Map<string, number>,
  genrePrefs: Map<string, number>,
  seriesProgress: Map<string, number>,
  maxAddedTime: number,
  minAddedTime: number
): ScoredBook {
  const reasons: string[] = [];
  let score = 0;

  // Author rating (35%)
  const authorRating = book.author_name ? authorRatings.get(book.author_name) : undefined;
  if (authorRating) {
    const authorScore = authorRating / 5;
    score += authorScore * WEIGHTS.AUTHOR_RATING;
    if (authorRating >= 4) {
      reasons.push(`You rated ${book.author_name} ${authorRating} stars`);
    }
  }

  // Book pre-rating (25%)
  if (book.rating) {
    const bookScore = book.rating / 5;
    score += bookScore * WEIGHTS.BOOK_RATING;
    reasons.push(`You pre-rated this book ${book.rating} stars`);
  }

  // Genre match (20%)
  if (book.genres.length > 0) {
    let genreScore = 0;
    const matchedGenres: string[] = [];
    for (const genre of book.genres) {
      const pref = genrePrefs.get(genre);
      if (pref) {
        genreScore += pref;
        matchedGenres.push(genre);
      }
    }
    genreScore = Math.min(genreScore / book.genres.length, 1);
    score += genreScore * WEIGHTS.GENRE_MATCH;
    if (matchedGenres.length > 0 && genreScore > 0.5) {
      reasons.push(`Matches your preference for ${matchedGenres.slice(0, 2).join(', ')}`);
    }
  }

  // Series priority (15%)
  if (book.series && book.series_sequence) {
    const expectedNext = seriesProgress.get(book.series);
    if (expectedNext !== undefined) {
      if (book.series_sequence === expectedNext) {
        score += 1 * WEIGHTS.SERIES_PRIORITY;
        reasons.push(`Next book in the ${book.series} series`);
      } else if (book.series_sequence === 1 && expectedNext === 0) {
        // First book in a series by a liked author
        if (authorRating && authorRating >= 4) {
          score += 0.5 * WEIGHTS.SERIES_PRIORITY;
          reasons.push(`First book in a new series by ${book.author_name}`);
        }
      }
    }
  }

  // Recency bonus (5%)
  if (book.date_added && maxAddedTime > minAddedTime) {
    const addedTime = new Date(book.date_added).getTime();
    const recencyScore = (addedTime - minAddedTime) / (maxAddedTime - minAddedTime);
    score += recencyScore * WEIGHTS.RECENCY;
  }

  return { book, score, reasons };
}

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const limit = parseInt(searchParams.get('limit') || '10');

    // Get all unfinished books
    const allBooks = getAllBooks(true);
    const unfinishedBooks = allBooks.filter(b => !b.is_finished);
    const skippedIds = new Set(getSkippedBookIds());

    // Filter out skipped books
    const candidateBooks = unfinishedBooks.filter(b => !skippedIds.has(b.id));

    if (candidateBooks.length === 0) {
      return NextResponse.json({
        recommendation: null,
        alternatives: [],
        message: unfinishedBooks.length === 0
          ? 'No unread books in your library'
          : 'All unread books have been skipped. Clear skipped books to see recommendations.',
      });
    }

    // Build author ratings map
    const authors = getAllAuthors();
    const authorRatings = new Map<string, number>();
    for (const author of authors) {
      if (author.rating) {
        authorRatings.set(author.name, author.rating);
      }
    }

    // Calculate genre preferences from highly-rated books
    const genrePrefs = calculateGenrePreferences(allBooks);

    // Calculate series progress
    const seriesProgress = new Map<string, number>();
    const finishedBooks = allBooks.filter(b => b.is_finished);
    for (const book of finishedBooks) {
      if (book.series && book.series_sequence) {
        const current = seriesProgress.get(book.series) || 0;
        seriesProgress.set(book.series, Math.max(current, book.series_sequence + 1));
      }
    }

    // Also check unfinished series where we have book 1 unread
    for (const book of candidateBooks) {
      if (book.series && !seriesProgress.has(book.series)) {
        seriesProgress.set(book.series, 1); // Expect book 1
      }
    }

    // Calculate time range for recency
    const addedTimes = candidateBooks
      .filter(b => b.date_added)
      .map(b => new Date(b.date_added!).getTime());
    const maxAddedTime = Math.max(...addedTimes, 0);
    const minAddedTime = Math.min(...addedTimes, 0);

    // Score all candidate books
    const scoredBooks = candidateBooks.map(book =>
      scoreBook(book, authorRatings, genrePrefs, seriesProgress, maxAddedTime, minAddedTime)
    );

    // Sort by score descending
    scoredBooks.sort((a, b) => b.score - a.score);

    // Get top recommendation and alternatives
    const topRecommendation = scoredBooks[0];
    const alternatives = scoredBooks.slice(1, limit);

    // Add a default reason if none
    if (topRecommendation.reasons.length === 0) {
      topRecommendation.reasons.push('From your unread backlog');
    }

    return NextResponse.json({
      recommendation: {
        book: topRecommendation.book,
        score: Math.round(topRecommendation.score * 100) / 100,
        reasons: topRecommendation.reasons,
      },
      alternatives: alternatives.map(a => ({
        book: a.book,
        score: Math.round(a.score * 100) / 100,
        reasons: a.reasons.length > 0 ? a.reasons : ['From your unread backlog'],
      })),
    });
  } catch (error) {
    console.error('Error getting recommendations:', error);
    return NextResponse.json(
      { error: 'Failed to get recommendations', details: String(error) },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { action, bookId } = body;

    if (action === 'skip' && bookId) {
      skipBook(bookId);
      return NextResponse.json({ success: true, action: 'skipped', bookId });
    }

    if (action === 'clearSkipped') {
      clearSkippedBooks();
      return NextResponse.json({ success: true, action: 'cleared' });
    }

    return NextResponse.json(
      { error: 'Invalid action' },
      { status: 400 }
    );
  } catch (error) {
    console.error('Error processing recommendation action:', error);
    return NextResponse.json(
      { error: 'Failed to process action', details: String(error) },
      { status: 500 }
    );
  }
}
