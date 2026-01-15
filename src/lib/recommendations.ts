import { getAllBooks, getAllAuthors, getSkippedBookIds, getGoodreadsBookRatings } from './db';
import { Book } from './types';

export interface ScoredBook {
  book: Book;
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

function calculateGenrePreferences(books: Book[]): Map<string, number> {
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
  book: Book,
  authorRatings: Map<string, number>,
  genrePrefs: Map<string, number>,
  seriesProgress: Map<string, number>,
  maxAddedTime: number,
  minAddedTime: number,
  currentlyReadingSeries?: string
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

export interface GetRecommendationsOptions {
  excludeBookIds?: string[];
  excludeSeries?: string;
  limit?: number;
  includeSkipped?: boolean;
  preferDifferentAuthor?: string;
  currentlyReadingSeries?: string;
  includeInProgress?: boolean;
}

export function getRecommendations(options: GetRecommendationsOptions = {}): ScoredBook[] {
  const {
    excludeBookIds = [],
    excludeSeries,
    limit = 10,
    includeSkipped = false,
    preferDifferentAuthor,
    currentlyReadingSeries,
    includeInProgress = false,
  } = options;

  // Get all books
  const allBooks = getAllBooks(true);
  const unfinishedBooks = allBooks.filter(b => !b.is_finished);
  const skippedIds = includeSkipped ? new Set<string>() : new Set(getSkippedBookIds());
  const excludeIds = new Set(excludeBookIds);

  // Filter candidates - exclude books currently being read (progress > 0) unless explicitly included
  let candidateBooks = unfinishedBooks.filter(b => {
    if (skippedIds.has(b.id)) return false;
    if (excludeIds.has(b.id)) return false;
    if (excludeSeries && b.series === excludeSeries) return false;
    // Exclude books that are in progress (currently being read)
    if (!includeInProgress && b.progress > 0) return false;
    return true;
  });

  if (candidateBooks.length === 0) {
    return [];
  }

  // Build author ratings map from direct author ratings
  const authors = getAllAuthors();
  const authorRatings = new Map<string, number>();
  for (const author of authors) {
    if (author.rating) {
      authorRatings.set(author.name, author.rating);
    }
  }

  // Also incorporate Goodreads book ratings to infer author preferences
  // This helps recommend books from authors you've enjoyed on Goodreads
  const goodreadsAuthorRatings = getGoodreadsBookRatings();
  for (const [authorName, avgRating] of goodreadsAuthorRatings) {
    // Only use Goodreads rating if we don't have a direct author rating
    if (!authorRatings.has(authorName)) {
      authorRatings.set(authorName, avgRating);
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

  // Account for currently reading book's series - expect the next book after current
  if (currentlyReadingSeries) {
    const currentBook = allBooks.find(b =>
      b.series === currentlyReadingSeries && !b.is_finished && b.progress > 0
    );
    if (currentBook?.series_sequence) {
      seriesProgress.set(currentlyReadingSeries, currentBook.series_sequence + 1);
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
  let scoredBooks = candidateBooks.map(book =>
    scoreBook(book, authorRatings, genrePrefs, seriesProgress, maxAddedTime, minAddedTime, currentlyReadingSeries)
  );

  // Sort by score descending
  scoredBooks.sort((a, b) => b.score - a.score);

  // If we prefer different author, boost books from different authors
  if (preferDifferentAuthor) {
    const sameAuthor = scoredBooks.filter(b => b.book.author_name === preferDifferentAuthor);
    const differentAuthor = scoredBooks.filter(b => b.book.author_name !== preferDifferentAuthor);
    // Prefer different authors but still include same author at the end
    scoredBooks = [...differentAuthor, ...sameAuthor];
  }

  // Return top N
  return scoredBooks.slice(0, limit);
}

// Get recommendations specifically for the "something different" slot
// Prefers different author/series from what's currently being read
export function getSomethingDifferent(
  currentBook: Book,
  nextInSeries: Book | null,
  count: number = 1
): ScoredBook[] {
  const excludeIds = [currentBook.id];
  if (nextInSeries) {
    excludeIds.push(nextInSeries.id);
  }

  return getRecommendations({
    excludeBookIds: excludeIds,
    excludeSeries: currentBook.series,
    preferDifferentAuthor: currentBook.author_name,
    currentlyReadingSeries: currentBook.series,
    limit: count,
  });
}

// Get a book similar to the currently reading book
// Used for "Up Next" in the Currently Listening module when there's no next in series
// Prioritizes: same author > same genre > similar style
export function getSimilarBook(
  currentBook: Book,
  nextInSeries: Book | null,
  excludeFromMainRec?: Book | null
): ScoredBook | null {
  const allBooks = getAllBooks(true);
  const unfinishedBooks = allBooks.filter(b => !b.is_finished);
  const skippedIds = new Set(getSkippedBookIds());

  // Build exclusion list
  const excludeIds = new Set([currentBook.id]);
  if (nextInSeries) excludeIds.add(nextInSeries.id);
  if (excludeFromMainRec) excludeIds.add(excludeFromMainRec.id);

  // Filter candidates
  const candidates = unfinishedBooks.filter(b => {
    if (skippedIds.has(b.id)) return false;
    if (excludeIds.has(b.id)) return false;
    if (b.progress > 0) return false; // Exclude in-progress books
    return true;
  });

  if (candidates.length === 0) return null;

  // Score candidates based on similarity to current book
  const scoredCandidates: ScoredBook[] = candidates.map(book => {
    let score = 0;
    const reasons: string[] = [];

    // Same author gets highest priority (40%)
    if (book.author_name && book.author_name === currentBook.author_name) {
      score += 0.4;
      reasons.push(`Another book by ${book.author_name}`);
    }

    // Genre overlap (35%)
    if (currentBook.genres.length > 0 && book.genres.length > 0) {
      const currentGenres = new Set(currentBook.genres);
      const matchingGenres = book.genres.filter(g => currentGenres.has(g));
      if (matchingGenres.length > 0) {
        const genreScore = matchingGenres.length / Math.max(currentBook.genres.length, book.genres.length);
        score += genreScore * 0.35;
        if (matchingGenres.length > 0) {
          reasons.push(`Similar genre: ${matchingGenres.slice(0, 2).join(', ')}`);
        }
      }
    }

    // Same series (but different book) gets a bonus (15%)
    // This handles cases where we might want book 1 of a series the author wrote
    if (book.series && book.series !== currentBook.series && book.author_name === currentBook.author_name) {
      score += 0.15;
      if (!reasons.some(r => r.includes(book.author_name || ''))) {
        reasons.push(`From ${book.author_name}'s ${book.series} series`);
      }
    }

    // Tag overlap (10%)
    if (currentBook.tags.length > 0 && book.tags.length > 0) {
      const currentTags = new Set(currentBook.tags);
      const matchingTags = book.tags.filter(t => currentTags.has(t));
      if (matchingTags.length > 0) {
        const tagScore = matchingTags.length / Math.max(currentBook.tags.length, book.tags.length);
        score += tagScore * 0.1;
      }
    }

    return { book, score, reasons };
  });

  // Sort by similarity score
  scoredCandidates.sort((a, b) => b.score - a.score);

  // Return the most similar book (if score is above threshold)
  const best = scoredCandidates[0];
  if (best && best.score > 0.1) {
    if (best.reasons.length === 0) {
      best.reasons.push('Similar to what you\'re reading');
    }
    return best;
  }

  return null;
}
