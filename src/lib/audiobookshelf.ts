// Audiobookshelf API Client

const ABS_URL = process.env.ABS_URL || 'http://localhost:13378';
const ABS_API_KEY = process.env.ABS_API_KEY || '';

interface ABSLibrary {
  id: string;
  name: string;
  mediaType: 'book' | 'podcast';
}

interface ABSLibraryItem {
  id: string;
  ino: string;
  libraryId: string;
  folderId: string;
  path: string;
  relPath: string;
  isFile: boolean;
  mtimeMs: number;
  ctimeMs: number;
  birthtimeMs: number;
  addedAt: number;
  updatedAt: number;
  media: ABSBookMedia;
  numFiles: number;
  size: number;
}

interface ABSBookMedia {
  libraryItemId: string;
  metadata: ABSBookMetadata;
  coverPath: string | null;
  tags: string[];
  numTracks: number;
  numAudioFiles: number;
  numChapters: number;
  numMissingParts: number;
  numInvalidAudioFiles: number;
  duration: number;
  size: number;
  ebookFileFormat: string | null;
}

interface ABSBookMetadata {
  title: string;
  subtitle: string | null;
  authors: Array<{ id: string; name: string }>;
  narrators: string[];
  series: Array<{ id: string; name: string; sequence: string | null }>;
  genres: string[];
  publishedYear: string | null;
  publishedDate: string | null;
  publisher: string | null;
  description: string | null;
  isbn: string | null;
  asin: string | null;
  language: string | null;
  explicit: boolean;
}

interface ABSMediaProgress {
  id: string;
  libraryItemId: string;
  episodeId: string | null;
  duration: number;
  progress: number;
  currentTime: number;
  isFinished: boolean;
  hideFromContinueListening: boolean;
  lastUpdate: number;
  startedAt: number;
  finishedAt: number | null;
}

interface ABSUser {
  id: string;
  username: string;
  mediaProgress: ABSMediaProgress[];
}

async function absRequest<T>(endpoint: string): Promise<T> {
  const response = await fetch(`${ABS_URL}${endpoint}`, {
    headers: {
      'Authorization': `Bearer ${ABS_API_KEY}`,
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`ABS API error: ${response.status} ${response.statusText}`);
  }

  return response.json();
}

export async function getLibraries(): Promise<ABSLibrary[]> {
  const data = await absRequest<{ libraries: ABSLibrary[] }>('/api/libraries');
  return data.libraries;
}

export async function getLibraryItems(libraryId: string): Promise<ABSLibraryItem[]> {
  const data = await absRequest<{ results: ABSLibraryItem[] }>(`/api/libraries/${libraryId}/items?limit=0`);
  return data.results;
}

export async function getCurrentUser(): Promise<ABSUser> {
  return absRequest<ABSUser>('/api/me');
}

export async function getItemCoverUrl(itemId: string): Promise<string> {
  return `${ABS_URL}/api/items/${itemId}/cover?token=${ABS_API_KEY}`;
}

export async function getAuthorImage(authorId: string): Promise<string> {
  return `${ABS_URL}/api/authors/${authorId}/image?token=${ABS_API_KEY}`;
}

// Sync all books from ABS to local database
export async function syncLibrary(): Promise<{
  synced: number;
  authors: number;
  errors: string[];
}> {
  const errors: string[] = [];
  let synced = 0;
  const authorSet = new Map<string, { id: string; name: string; bookCount: number }>();

  try {
    // Get all libraries
    const libraries = await getLibraries();
    const bookLibraries = libraries.filter(lib => lib.mediaType === 'book');

    // Get current user for progress info
    const user = await getCurrentUser();
    const progressMap = new Map<string, ABSMediaProgress>();
    for (const progress of user.mediaProgress) {
      progressMap.set(progress.libraryItemId, progress);
    }

    // Import here to avoid circular dependency
    const { upsertBook, upsertAuthor } = await import('./db');

    // Sync each library
    for (const library of bookLibraries) {
      try {
        const items = await getLibraryItems(library.id);

        for (const item of items) {
          try {
            const metadata = item.media.metadata;
            const progress = progressMap.get(item.id);

            // Get primary author
            const primaryAuthor = metadata.authors?.[0];
            const authorName = primaryAuthor?.name || 'Unknown Author';

            // Track authors
            if (primaryAuthor) {
              const existing = authorSet.get(authorName);
              if (existing) {
                existing.bookCount++;
              } else {
                authorSet.set(authorName, {
                  id: primaryAuthor.id || `author-${authorName.toLowerCase().replace(/\s+/g, '-')}`,
                  name: authorName,
                  bookCount: 1,
                });
              }
            }

            // Get primary series
            const primarySeries = metadata.series?.[0];

            // Build cover URL
            const coverPath = item.media.coverPath ? await getItemCoverUrl(item.id) : undefined;

            upsertBook({
              id: item.id,
              abs_id: item.id,
              title: metadata.title,
              subtitle: metadata.subtitle || undefined,
              author_name: authorName,
              narrator: metadata.narrators?.join(', ') || undefined,
              series: primarySeries?.name || undefined,
              series_sequence: primarySeries?.sequence ? parseFloat(primarySeries.sequence) : undefined,
              genres: metadata.genres || [],
              tags: item.media.tags || [],
              description: metadata.description || undefined,
              cover_path: coverPath,
              duration: item.media.duration || 0,
              is_finished: progress?.isFinished || false,
              progress: progress?.progress || 0,
              date_added: item.addedAt ? new Date(item.addedAt).toISOString() : undefined,
              finished_at: progress?.finishedAt ? new Date(progress.finishedAt).toISOString() : undefined,
            });

            synced++;
          } catch (err) {
            errors.push(`Failed to sync item ${item.id}: ${err}`);
          }
        }
      } catch (err) {
        errors.push(`Failed to sync library ${library.id}: ${err}`);
      }
    }

    // Upsert all authors
    for (const [, author] of authorSet) {
      upsertAuthor({
        id: author.id,
        abs_id: author.id,
        name: author.name,
        book_count: author.bookCount,
      });
    }

  } catch (err) {
    errors.push(`Sync failed: ${err}`);
  }

  return {
    synced,
    authors: authorSet.size,
    errors,
  };
}

export { ABS_URL, ABS_API_KEY };
