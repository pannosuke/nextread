import Database from 'better-sqlite3';
import path from 'path';

const DB_PATH = process.env.DATABASE_PATH || path.join(process.cwd(), 'data', 'nextread.db');

let db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    initializeSchema();
  }
  return db;
}

function initializeSchema() {
  const database = db!;

  // Books table - cached from Audiobookshelf
  database.exec(`
    CREATE TABLE IF NOT EXISTS books (
      id TEXT PRIMARY KEY,
      abs_id TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      subtitle TEXT,
      author_name TEXT,
      narrator TEXT,
      series TEXT,
      series_sequence REAL,
      genres TEXT DEFAULT '[]',
      tags TEXT DEFAULT '[]',
      description TEXT,
      cover_path TEXT,
      duration REAL DEFAULT 0,
      is_finished INTEGER DEFAULT 0,
      progress REAL DEFAULT 0,
      date_added TEXT,
      finished_at TEXT,
      has_audio INTEGER DEFAULT 0,
      ebook_format TEXT,
      last_synced TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Add media type columns if they don't exist (migration for existing databases)
  try {
    database.exec(`ALTER TABLE books ADD COLUMN has_audio INTEGER DEFAULT 0`);
  } catch {
    // Column already exists
  }
  try {
    database.exec(`ALTER TABLE books ADD COLUMN ebook_format TEXT`);
  } catch {
    // Column already exists
  }
  try {
    database.exec(`ALTER TABLE books ADD COLUMN last_update INTEGER`);
  } catch {
    // Column already exists
  }

  // Authors table
  database.exec(`
    CREATE TABLE IF NOT EXISTS authors (
      id TEXT PRIMARY KEY,
      abs_id TEXT UNIQUE,
      name TEXT NOT NULL UNIQUE,
      description TEXT,
      image_path TEXT,
      book_count INTEGER DEFAULT 0,
      last_synced TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Book ratings - supports half-star ratings (0.5 increments)
  database.exec(`
    CREATE TABLE IF NOT EXISTS book_ratings (
      book_id TEXT PRIMARY KEY,
      rating REAL CHECK(rating >= 0.5 AND rating <= 5 AND (rating * 2) = ROUND(rating * 2)),
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
    )
  `);

  // Author ratings - supports half-star ratings (0.5 increments)
  database.exec(`
    CREATE TABLE IF NOT EXISTS author_ratings (
      author_id TEXT PRIMARY KEY,
      rating REAL CHECK(rating >= 0.5 AND rating <= 5 AND (rating * 2) = ROUND(rating * 2)),
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (author_id) REFERENCES authors(id) ON DELETE CASCADE
    )
  `);

  // Skipped recommendations (to avoid showing the same book repeatedly)
  database.exec(`
    CREATE TABLE IF NOT EXISTS skipped_books (
      book_id TEXT PRIMARY KEY,
      skipped_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
    )
  `);

  // Goodreads books - for books you've read outside ABS library
  database.exec(`
    CREATE TABLE IF NOT EXISTS goodreads_books (
      id TEXT PRIMARY KEY,
      goodreads_id TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      author_name TEXT,
      isbn TEXT,
      isbn13 TEXT,
      publisher TEXT,
      year_published INTEGER,
      page_count INTEGER,
      date_read TEXT,
      date_added TEXT,
      goodreads_rating REAL,
      my_rating REAL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Add my_rating column if it doesn't exist (migration for existing databases)
  try {
    database.exec(`ALTER TABLE goodreads_books ADD COLUMN my_rating REAL`);
  } catch {
    // Column already exists
  }

  // Create indexes for common queries
  database.exec(`
    CREATE INDEX IF NOT EXISTS idx_books_is_finished ON books(is_finished);
    CREATE INDEX IF NOT EXISTS idx_books_author_name ON books(author_name);
    CREATE INDEX IF NOT EXISTS idx_books_series ON books(series);
  `);
}

// Book operations
export interface Book {
  id: string;
  abs_id: string;
  title: string;
  subtitle?: string;
  author_name?: string;
  narrator?: string;
  series?: string;
  series_sequence?: number;
  genres: string[];
  tags: string[];
  description?: string;
  cover_path?: string;
  duration: number;
  is_finished: boolean;
  progress: number;
  date_added?: string;
  finished_at?: string;
  has_audio: boolean;
  ebook_format?: string;
  last_update?: number;
  rating?: number;
}

export interface Author {
  id: string;
  abs_id?: string;
  name: string;
  description?: string;
  image_path?: string;
  book_count: number;
  rating?: number;
}

export function getAllBooks(includeFinished = true): Book[] {
  const db = getDb();
  const query = includeFinished
    ? `SELECT b.*, br.rating FROM books b LEFT JOIN book_ratings br ON b.id = br.book_id ORDER BY b.title`
    : `SELECT b.*, br.rating FROM books b LEFT JOIN book_ratings br ON b.id = br.book_id WHERE b.is_finished = 0 ORDER BY b.title`;

  const rows = db.prepare(query).all() as Array<Record<string, unknown>>;
  return rows.map(row => ({
    ...row,
    genres: JSON.parse(row.genres as string || '[]'),
    tags: JSON.parse(row.tags as string || '[]'),
    is_finished: Boolean(row.is_finished),
    has_audio: Boolean(row.has_audio),
  })) as Book[];
}

export function getBookById(id: string): Book | null {
  const db = getDb();
  const row = db.prepare(`
    SELECT b.*, br.rating
    FROM books b
    LEFT JOIN book_ratings br ON b.id = br.book_id
    WHERE b.id = ?
  `).get(id) as Record<string, unknown> | undefined;

  if (!row) return null;

  return {
    ...row,
    genres: JSON.parse(row.genres as string || '[]'),
    tags: JSON.parse(row.tags as string || '[]'),
    is_finished: Boolean(row.is_finished),
    has_audio: Boolean(row.has_audio),
  } as Book;
}

// Check if a book exists in the ABS library by title and author
export function bookExistsInLibrary(title: string, authorName?: string): boolean {
  const db = getDb();
  // Normalize the title for comparison (case-insensitive, trim whitespace)
  const normalizedTitle = title.toLowerCase().trim();

  if (authorName) {
    const normalizedAuthor = authorName.toLowerCase().trim();
    const row = db.prepare(`
      SELECT 1 FROM books
      WHERE LOWER(TRIM(title)) = ? AND LOWER(TRIM(author_name)) = ?
      LIMIT 1
    `).get(normalizedTitle, normalizedAuthor);
    return row !== undefined;
  } else {
    const row = db.prepare(`
      SELECT 1 FROM books
      WHERE LOWER(TRIM(title)) = ?
      LIMIT 1
    `).get(normalizedTitle);
    return row !== undefined;
  }
}

export function upsertBook(book: Omit<Book, 'rating'>): void {
  const db = getDb();
  db.prepare(`
    INSERT INTO books (id, abs_id, title, subtitle, author_name, narrator, series, series_sequence, genres, tags, description, cover_path, duration, is_finished, progress, date_added, finished_at, has_audio, ebook_format, last_update, last_synced)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(abs_id) DO UPDATE SET
      title = excluded.title,
      subtitle = excluded.subtitle,
      author_name = excluded.author_name,
      narrator = excluded.narrator,
      series = excluded.series,
      series_sequence = excluded.series_sequence,
      genres = excluded.genres,
      tags = excluded.tags,
      description = excluded.description,
      cover_path = excluded.cover_path,
      duration = excluded.duration,
      is_finished = excluded.is_finished,
      progress = excluded.progress,
      date_added = excluded.date_added,
      finished_at = excluded.finished_at,
      has_audio = excluded.has_audio,
      ebook_format = excluded.ebook_format,
      last_update = excluded.last_update,
      last_synced = CURRENT_TIMESTAMP
  `).run(
    book.id,
    book.abs_id,
    book.title,
    book.subtitle || null,
    book.author_name || null,
    book.narrator || null,
    book.series || null,
    book.series_sequence || null,
    JSON.stringify(book.genres || []),
    JSON.stringify(book.tags || []),
    book.description || null,
    book.cover_path || null,
    book.duration || 0,
    book.is_finished ? 1 : 0,
    book.progress || 0,
    book.date_added || null,
    book.finished_at || null,
    book.has_audio ? 1 : 0,
    book.ebook_format || null,
    book.last_update || null
  );
}

// Delete books that no longer exist in ABS (keeps Goodreads books)
export function deleteStaleBooks(currentAbsIds: Set<string>): number {
  const db = getDb();
  // Get all ABS book IDs currently in the database (exclude Goodreads books which start with 'gr-')
  const existingBooks = db.prepare(`
    SELECT id FROM books WHERE id NOT LIKE 'gr-%'
  `).all() as { id: string }[];

  let deleted = 0;
  for (const book of existingBooks) {
    if (!currentAbsIds.has(book.id)) {
      // Delete the book and its rating
      db.prepare('DELETE FROM book_ratings WHERE book_id = ?').run(book.id);
      db.prepare('DELETE FROM skipped_books WHERE book_id = ?').run(book.id);
      db.prepare('DELETE FROM books WHERE id = ?').run(book.id);
      deleted++;
    }
  }
  return deleted;
}

// Author operations
export interface AuthorWithStats extends Author {
  finished_count: number;
  last_read_title?: string;
  last_read_date?: string;
}

export function getAllAuthors(): AuthorWithStats[] {
  const db = getDb();
  const rows = db.prepare(`
    SELECT
      a.*,
      ar.rating,
      COALESCE((SELECT COUNT(*) FROM books b WHERE b.author_name = a.name AND b.is_finished = 1), 0) as finished_count,
      (SELECT title FROM books b WHERE b.author_name = a.name AND b.is_finished = 1 ORDER BY b.finished_at DESC LIMIT 1) as last_read_title,
      (SELECT finished_at FROM books b WHERE b.author_name = a.name AND b.is_finished = 1 ORDER BY b.finished_at DESC LIMIT 1) as last_read_date
    FROM authors a
    LEFT JOIN author_ratings ar ON a.id = ar.author_id
    ORDER BY a.name
  `).all() as AuthorWithStats[];
  return rows;
}

export function getAuthorById(id: string): Author | null {
  const db = getDb();
  return db.prepare(`
    SELECT a.*, ar.rating
    FROM authors a
    LEFT JOIN author_ratings ar ON a.id = ar.author_id
    WHERE a.id = ?
  `).get(id) as Author | null;
}

export function getAuthorByName(name: string): Author | null {
  const db = getDb();
  return db.prepare(`
    SELECT a.*, ar.rating
    FROM authors a
    LEFT JOIN author_ratings ar ON a.id = ar.author_id
    WHERE a.name = ?
  `).get(name) as Author | null;
}

export function upsertAuthor(author: Omit<Author, 'rating'>): void {
  const db = getDb();
  db.prepare(`
    INSERT INTO authors (id, abs_id, name, description, image_path, book_count, last_synced)
    VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(name) DO UPDATE SET
      abs_id = COALESCE(excluded.abs_id, authors.abs_id),
      description = COALESCE(excluded.description, authors.description),
      image_path = COALESCE(excluded.image_path, authors.image_path),
      book_count = excluded.book_count,
      last_synced = CURRENT_TIMESTAMP
  `).run(
    author.id,
    author.abs_id || null,
    author.name,
    author.description || null,
    author.image_path || null,
    author.book_count || 0
  );
}

export function getBooksByAuthor(authorName: string): Book[] {
  const db = getDb();
  const rows = db.prepare(`
    SELECT b.*, br.rating
    FROM books b
    LEFT JOIN book_ratings br ON b.id = br.book_id
    WHERE b.author_name = ?
    ORDER BY b.series, b.series_sequence, b.title
  `).all(authorName) as Array<Record<string, unknown>>;

  return rows.map(row => ({
    ...row,
    genres: JSON.parse(row.genres as string || '[]'),
    tags: JSON.parse(row.tags as string || '[]'),
    is_finished: Boolean(row.is_finished),
    has_audio: Boolean(row.has_audio),
  })) as Book[];
}

// Rating operations
export function setBookRating(bookId: string, rating: number): void {
  const db = getDb();
  db.prepare(`
    INSERT INTO book_ratings (book_id, rating, updated_at)
    VALUES (?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(book_id) DO UPDATE SET
      rating = excluded.rating,
      updated_at = CURRENT_TIMESTAMP
  `).run(bookId, rating);
}

export function removeBookRating(bookId: string): void {
  const db = getDb();
  db.prepare('DELETE FROM book_ratings WHERE book_id = ?').run(bookId);
}

export function setAuthorRating(authorId: string, rating: number): void {
  const db = getDb();
  db.prepare(`
    INSERT INTO author_ratings (author_id, rating, updated_at)
    VALUES (?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(author_id) DO UPDATE SET
      rating = excluded.rating,
      updated_at = CURRENT_TIMESTAMP
  `).run(authorId, rating);
}

export function removeAuthorRating(authorId: string): void {
  const db = getDb();
  db.prepare('DELETE FROM author_ratings WHERE author_id = ?').run(authorId);
}

// Skip operations for recommendations
export function skipBook(bookId: string): void {
  const db = getDb();
  db.prepare(`
    INSERT OR REPLACE INTO skipped_books (book_id, skipped_at)
    VALUES (?, CURRENT_TIMESTAMP)
  `).run(bookId);
}

export function getSkippedBookIds(): string[] {
  const db = getDb();
  const rows = db.prepare('SELECT book_id FROM skipped_books').all() as Array<{ book_id: string }>;
  return rows.map(r => r.book_id);
}

export function clearSkippedBooks(): void {
  const db = getDb();
  db.prepare('DELETE FROM skipped_books').run();
}

// Currently reading - book with progress > 0 and not finished, ordered by most recently listened
export function getCurrentlyReading(): Book | null {
  const db = getDb();
  const row = db.prepare(`
    SELECT b.*, br.rating
    FROM books b
    LEFT JOIN book_ratings br ON b.id = br.book_id
    WHERE b.is_finished = 0 AND b.progress > 0
    ORDER BY b.last_update DESC NULLS LAST, b.progress DESC
    LIMIT 1
  `).get() as Record<string, unknown> | undefined;

  if (!row) return null;

  return {
    ...row,
    genres: JSON.parse(row.genres as string || '[]'),
    tags: JSON.parse(row.tags as string || '[]'),
    is_finished: Boolean(row.is_finished),
    has_audio: Boolean(row.has_audio),
  } as Book;
}

// Mark book as finished
export function markBookAsFinished(bookId: string): void {
  const db = getDb();
  db.prepare(`
    UPDATE books
    SET is_finished = 1, progress = 1, finished_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(bookId);
}

// Get next book in series (unfinished, higher sequence number)
export function getNextInSeries(series: string, currentSequence: number): Book | null {
  const db = getDb();
  const row = db.prepare(`
    SELECT b.*, br.rating
    FROM books b
    LEFT JOIN book_ratings br ON b.id = br.book_id
    WHERE b.series = ? AND b.series_sequence > ? AND b.is_finished = 0
    ORDER BY b.series_sequence ASC
    LIMIT 1
  `).get(series, currentSequence) as Record<string, unknown> | undefined;

  if (!row) return null;

  return {
    ...row,
    genres: JSON.parse(row.genres as string || '[]'),
    tags: JSON.parse(row.tags as string || '[]'),
    is_finished: Boolean(row.is_finished),
    has_audio: Boolean(row.has_audio),
  } as Book;
}

// Stats
export function getStats() {
  const db = getDb();
  const totalBooks = (db.prepare('SELECT COUNT(*) as count FROM books').get() as { count: number }).count;
  const finishedBooks = (db.prepare('SELECT COUNT(*) as count FROM books WHERE is_finished = 1').get() as { count: number }).count;
  const unfinishedBooks = totalBooks - finishedBooks;
  const ratedBooks = (db.prepare('SELECT COUNT(*) as count FROM book_ratings').get() as { count: number }).count;
  const totalAuthors = (db.prepare('SELECT COUNT(*) as count FROM authors').get() as { count: number }).count;
  const ratedAuthors = (db.prepare('SELECT COUNT(*) as count FROM author_ratings').get() as { count: number }).count;

  return {
    totalBooks,
    finishedBooks,
    unfinishedBooks,
    ratedBooks,
    totalAuthors,
    ratedAuthors,
  };
}

// Goodreads book operations
export interface GoodreadsBookRecord {
  id: string;
  goodreads_id: string;
  title: string;
  author_name?: string;
  isbn?: string;
  isbn13?: string;
  publisher?: string;
  year_published?: number;
  page_count?: number;
  date_read?: string;
  date_added?: string;
  goodreads_rating?: number;
  my_rating?: number;
}

export function upsertGoodreadsBook(book: GoodreadsBookRecord): void {
  const db = getDb();
  db.prepare(`
    INSERT INTO goodreads_books (id, goodreads_id, title, author_name, isbn, isbn13, publisher, year_published, page_count, date_read, date_added, goodreads_rating, my_rating)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(goodreads_id) DO UPDATE SET
      title = excluded.title,
      author_name = excluded.author_name,
      isbn = excluded.isbn,
      isbn13 = excluded.isbn13,
      publisher = excluded.publisher,
      year_published = excluded.year_published,
      page_count = excluded.page_count,
      date_read = excluded.date_read,
      date_added = excluded.date_added,
      goodreads_rating = excluded.goodreads_rating,
      my_rating = COALESCE(excluded.my_rating, goodreads_books.my_rating)
  `).run(
    book.id,
    book.goodreads_id,
    book.title,
    book.author_name || null,
    book.isbn || null,
    book.isbn13 || null,
    book.publisher || null,
    book.year_published || null,
    book.page_count || null,
    book.date_read || null,
    book.date_added || null,
    book.goodreads_rating || null,
    book.my_rating || null
  );
}

export function upsertGoodreadsAuthor(author: { name: string }): void {
  const db = getDb();
  // Generate an ID for the author
  const authorId = `gr-author-${author.name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')}`;

  db.prepare(`
    INSERT INTO authors (id, name, book_count, last_synced)
    VALUES (?, ?, 0, CURRENT_TIMESTAMP)
    ON CONFLICT(name) DO NOTHING
  `).run(authorId, author.name);
}

export function getGoodreadsBooks(): GoodreadsBookRecord[] {
  const db = getDb();
  return db.prepare('SELECT * FROM goodreads_books ORDER BY date_read DESC').all() as GoodreadsBookRecord[];
}

export function getGoodreadsBookRatings(): Map<string, number> {
  const db = getDb();
  const rows = db.prepare(`
    SELECT author_name, my_rating as rating
    FROM goodreads_books
    WHERE author_name IS NOT NULL AND my_rating IS NOT NULL
  `).all() as Array<{ author_name: string; rating: number }>;

  // Group ratings by author for recommendation algorithm
  const authorRatings = new Map<string, number[]>();
  for (const row of rows) {
    const existing = authorRatings.get(row.author_name) || [];
    existing.push(row.rating);
    authorRatings.set(row.author_name, existing);
  }

  // Average ratings per author
  const result = new Map<string, number>();
  for (const [author, ratings] of authorRatings) {
    const avg = ratings.reduce((a, b) => a + b, 0) / ratings.length;
    result.set(author, avg);
  }

  return result;
}

export function getGoodreadsStats() {
  const db = getDb();
  const totalBooks = (db.prepare('SELECT COUNT(*) as count FROM goodreads_books').get() as { count: number }).count;
  const booksWithRatings = (db.prepare(`
    SELECT COUNT(*) as count FROM goodreads_books WHERE my_rating IS NOT NULL
  `).get() as { count: number }).count;
  const uniqueAuthors = (db.prepare(`
    SELECT COUNT(DISTINCT author_name) as count FROM goodreads_books WHERE author_name IS NOT NULL
  `).get() as { count: number }).count;

  return {
    totalBooks,
    booksWithRatings,
    uniqueAuthors,
  };
}
