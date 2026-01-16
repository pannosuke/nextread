// Audiobookshelf API Client

const ABS_URL = process.env.ABS_URL || 'http://localhost:13378';
const ABS_API_KEY = process.env.ABS_API_KEY || '';

// Strip HTML tags from descriptions
function stripHtml(html: string | null | undefined): string | undefined {
  if (!html) return undefined;
  return html
    .replace(/<[^>]*>/g, '') // Remove HTML tags
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ') // Normalize whitespace
    .trim();
}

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
  authors?: Array<{ id: string; name: string }>;
  authorName?: string; // Flat field from ABS API
  narrators?: string[];
  narratorName?: string; // Flat field from ABS API
  series?: Array<{ id: string; name: string; sequence: string | null }>;
  seriesName?: string; // Flat field like "Series Name #2"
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

async function absRequest<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${ABS_URL}${endpoint}`, {
    ...options,
    headers: {
      'Authorization': `Bearer ${ABS_API_KEY}`,
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  });

  if (!response.ok) {
    throw new Error(`ABS API error: ${response.status} ${response.statusText}`);
  }

  return response.json();
}

// Mark a book as finished in Audiobookshelf
export async function markBookFinishedInABS(libraryItemId: string): Promise<void> {
  await absRequest(`/api/me/progress/${libraryItemId}`, {
    method: 'PATCH',
    body: JSON.stringify({
      isFinished: true,
      progress: 1,
      finishedAt: Date.now(),
    }),
  });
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
  deleted: number;
  authors: number;
  errors: string[];
}> {
  const errors: string[] = [];
  let synced = 0;
  let deleted = 0;
  const authorSet = new Map<string, { id: string; name: string; bookCount: number }>();
  const currentAbsIds = new Set<string>();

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
    const { upsertBook, upsertAuthor, deleteStaleBooks } = await import('./db');

    // Sync each library
    for (const library of bookLibraries) {
      try {
        const items = await getLibraryItems(library.id);

        for (const item of items) {
          try {
            const metadata = item.media.metadata;
            const progress = progressMap.get(item.id);

            // Get primary author - authorName is the flat field from ABS API
            const authorName = metadata.authorName || metadata.authors?.[0]?.name || 'Unknown Author';

            // Track authors
            if (authorName !== 'Unknown Author') {
              const existing = authorSet.get(authorName);
              if (existing) {
                existing.bookCount++;
              } else {
                const primaryAuthor = metadata.authors?.[0];
                authorSet.set(authorName, {
                  id: primaryAuthor?.id || `author-${authorName.toLowerCase().replace(/\s+/g, '-')}`,
                  name: authorName,
                  bookCount: 1,
                });
              }
            }

            // Get series info - parse from seriesName if available (format: "Series Name #2")
            let seriesName: string | undefined;
            let seriesSequence: number | undefined;
            if (metadata.seriesName) {
              const match = metadata.seriesName.match(/^(.+?)\s*#(\d+(?:\.\d+)?)$/);
              if (match) {
                seriesName = match[1].trim();
                seriesSequence = parseFloat(match[2]);
              } else {
                seriesName = metadata.seriesName;
              }
            } else if (metadata.series?.[0]) {
              const primarySeries = metadata.series[0];
              seriesName = primarySeries.name;
              seriesSequence = primarySeries.sequence ? parseFloat(primarySeries.sequence) : undefined;
            }

            // Get narrator
            const narrator = metadata.narratorName || metadata.narrators?.join(', ');

            // Build cover URL
            const coverPath = item.media.coverPath ? await getItemCoverUrl(item.id) : undefined;

            // Determine media types available
            const hasAudio = (item.media.numAudioFiles || 0) > 0;
            const ebookFormat = item.media.ebookFileFormat || undefined;

            // Track this ABS ID as current
            currentAbsIds.add(item.id);

            upsertBook({
              id: item.id,
              abs_id: item.id,
              title: metadata.title,
              subtitle: metadata.subtitle || undefined,
              author_name: authorName,
              narrator: narrator || undefined,
              series: seriesName,
              series_sequence: seriesSequence,
              genres: metadata.genres || [],
              tags: item.media.tags || [],
              description: stripHtml(metadata.description),
              cover_path: coverPath,
              duration: item.media.duration || 0,
              is_finished: progress?.isFinished || false,
              progress: progress?.progress || 0,
              date_added: item.addedAt ? new Date(item.addedAt).toISOString() : undefined,
              finished_at: progress?.finishedAt ? new Date(progress.finishedAt).toISOString() : undefined,
              has_audio: hasAudio,
              ebook_format: ebookFormat,
              last_update: progress?.lastUpdate || undefined,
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

    // Delete books that no longer exist in ABS
    deleted = deleteStaleBooks(currentAbsIds);

  } catch (err) {
    errors.push(`Sync failed: ${err}`);
  }

  return {
    synced,
    deleted,
    authors: authorSet.size,
    errors,
  };
}

export { ABS_URL, ABS_API_KEY };
