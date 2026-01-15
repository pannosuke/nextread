// Goodreads CSV Import

export interface GoodreadsBook {
  bookId: string;
  title: string;
  author: string;
  authorLastFirst: string;
  additionalAuthors: string;
  isbn: string;
  isbn13: string;
  myRating: number;
  averageRating: number;
  publisher: string;
  binding: string;
  numberOfPages: number;
  yearPublished: number | null;
  originalPublicationYear: number | null;
  dateRead: string | null;
  dateAdded: string | null;
  bookshelves: string[];
  exclusiveShelf: 'read' | 'currently-reading' | 'to-read';
  readCount: number;
}

export interface GoodreadsImportResult {
  totalRows: number;
  booksImported: number;
  authorsImported: number;
  ratingsImported: number;
  skipped: number;
  skippedExisting: number;
  errors: string[];
}

// Parse a Goodreads date (YYYY/MM/DD) to ISO string
function parseGoodreadsDate(dateStr: string | null | undefined): string | null {
  if (!dateStr || dateStr.trim() === '') return null;
  // Format is YYYY/MM/DD
  const parts = dateStr.split('/');
  if (parts.length !== 3) return null;
  const [year, month, day] = parts;
  return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
}

// Parse ISBN - Goodreads wraps them in ="..." format
function parseISBN(isbnStr: string | null | undefined): string {
  if (!isbnStr) return '';
  // Remove ="..." wrapper and quotes
  return isbnStr.replace(/^="?/, '').replace(/"?$/, '').replace(/"/g, '').trim();
}

// Parse a CSV line handling quoted fields
function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        // Escaped quote
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current);

  return result;
}

export function parseGoodreadsCSV(csvContent: string): GoodreadsBook[] {
  const lines = csvContent.split('\n').filter(line => line.trim());
  if (lines.length < 2) return [];

  // Parse header
  const header = parseCSVLine(lines[0]);
  const columnIndex = new Map<string, number>();
  header.forEach((col, idx) => {
    columnIndex.set(col.trim(), idx);
  });

  const books: GoodreadsBook[] = [];

  for (let i = 1; i < lines.length; i++) {
    try {
      const values = parseCSVLine(lines[i]);

      const getValue = (colName: string): string => {
        const idx = columnIndex.get(colName);
        return idx !== undefined ? (values[idx] || '').trim() : '';
      };

      const getNumber = (colName: string): number => {
        const val = getValue(colName);
        const num = parseFloat(val);
        return isNaN(num) ? 0 : num;
      };

      const exclusiveShelf = getValue('Exclusive Shelf') as 'read' | 'currently-reading' | 'to-read';

      const book: GoodreadsBook = {
        bookId: getValue('Book Id'),
        title: getValue('Title'),
        author: getValue('Author'),
        authorLastFirst: getValue('Author l-f'),
        additionalAuthors: getValue('Additional Authors'),
        isbn: parseISBN(getValue('ISBN')),
        isbn13: parseISBN(getValue('ISBN13')),
        myRating: getNumber('My Rating'),
        averageRating: getNumber('Average Rating'),
        publisher: getValue('Publisher'),
        binding: getValue('Binding'),
        numberOfPages: getNumber('Number of Pages'),
        yearPublished: getNumber('Year Published') || null,
        originalPublicationYear: getNumber('Original Publication Year') || null,
        dateRead: parseGoodreadsDate(getValue('Date Read')),
        dateAdded: parseGoodreadsDate(getValue('Date Added')),
        bookshelves: getValue('Bookshelves').split(',').map(s => s.trim()).filter(Boolean),
        exclusiveShelf: exclusiveShelf || 'to-read',
        readCount: getNumber('Read Count'),
      };

      // Only include if we have at least a title
      if (book.title) {
        books.push(book);
      }
    } catch (err) {
      console.error(`Error parsing line ${i}:`, err);
    }
  }

  return books;
}

export async function importGoodreadsBooks(books: GoodreadsBook[]): Promise<GoodreadsImportResult> {
  const { upsertGoodreadsBook, upsertGoodreadsAuthor, bookExistsInLibrary } = await import('./db');

  const result: GoodreadsImportResult = {
    totalRows: books.length,
    booksImported: 0,
    authorsImported: 0,
    ratingsImported: 0,
    skipped: 0,
    skippedExisting: 0,
    errors: [],
  };

  const authorsSet = new Set<string>();

  for (const grBook of books) {
    try {
      // Only import books that have been read
      if (grBook.exclusiveShelf !== 'read') {
        result.skipped++;
        continue;
      }

      // Skip books that already exist in the ABS library
      if (bookExistsInLibrary(grBook.title, grBook.author)) {
        result.skippedExisting++;
        continue;
      }

      // Generate a unique ID for Goodreads books
      const bookId = `gr-${grBook.bookId}`;

      // Track if we have a rating
      const hasRating = grBook.myRating > 0;

      // Upsert the book with rating included
      upsertGoodreadsBook({
        id: bookId,
        goodreads_id: grBook.bookId,
        title: grBook.title,
        author_name: grBook.author,
        isbn: grBook.isbn || undefined,
        isbn13: grBook.isbn13 || undefined,
        publisher: grBook.publisher || undefined,
        year_published: grBook.yearPublished || undefined,
        page_count: grBook.numberOfPages || undefined,
        date_read: grBook.dateRead || undefined,
        date_added: grBook.dateAdded || undefined,
        goodreads_rating: grBook.averageRating || undefined,
        my_rating: hasRating ? grBook.myRating : undefined,
      });

      result.booksImported++;

      if (hasRating) {
        result.ratingsImported++;
      }

      // Track authors (still add authors even if all their books are in ABS - for rating purposes)
      if (grBook.author && !authorsSet.has(grBook.author)) {
        authorsSet.add(grBook.author);
        upsertGoodreadsAuthor({
          name: grBook.author,
        });
        result.authorsImported++;
      }
    } catch (err) {
      result.errors.push(`Error importing "${grBook.title}": ${err}`);
    }
  }

  return result;
}
