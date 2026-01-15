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
      last_synced TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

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

  // Book ratings
  database.exec(`
    CREATE TABLE IF NOT EXISTS book_ratings (
      book_id TEXT PRIMARY KEY,
      rating INTEGER CHECK(rating >= 1 AND rating <= 5),
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
    )
  `);

  // Author ratings
  database.exec(`
    CREATE TABLE IF NOT EXISTS author_ratings (
      author_id TEXT PRIMARY KEY,
      rating INTEGER CHECK(rating >= 1 AND rating <= 5),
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
  } as Book;
}

export function upsertBook(book: Omit<Book, 'rating'>): void {
  const db = getDb();
  db.prepare(`
    INSERT INTO books (id, abs_id, title, subtitle, author_name, narrator, series, series_sequence, genres, tags, description, cover_path, duration, is_finished, progress, date_added, finished_at, last_synced)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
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
    book.finished_at || null
  );
}

// Author operations
export function getAllAuthors(): Author[] {
  const db = getDb();
  const rows = db.prepare(`
    SELECT a.*, ar.rating
    FROM authors a
    LEFT JOIN author_ratings ar ON a.id = ar.author_id
    ORDER BY a.name
  `).all() as Author[];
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
