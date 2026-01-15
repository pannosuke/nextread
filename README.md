# NextRead

A personal book recommendation and discovery tool that helps you decide what to read next from your Audiobookshelf library, with smart recommendations powered by your reading history.

## Problem Statement

You have a growing audiobook library but face two challenges:
1. **Decision paralysis** - "What should I read next?" from your backlog
2. **Discovery** - Finding new books that match your taste and are actually available

## Solution

NextRead connects to your Audiobookshelf library and provides:
- **Smart "What's Next" recommendations** based on your ratings and reading history
- **Backlog prioritization** - Surface unread books you already own
- **Author and book ratings** - Rate on a 1-5 scale to train recommendations
- **Clean, Jellyseerr-inspired UI** - Beautiful dark interface for browsing your library

## Tech Stack

- **Frontend**: Next.js 15 with TypeScript, Tailwind CSS
- **Backend**: Next.js API Routes
- **Database**: SQLite with better-sqlite3
- **Integrations**:
  - Audiobookshelf API (primary library source)
  - Hardcover.app GraphQL API (future: discovery/recommendations)
- **Deployment**: Docker Compose

## Features

### Phase 1: Core (MVP) ✅
- [x] Connect to Audiobookshelf via API
- [x] Display all books from library (read and unread)
- [x] Star ratings for books (half-star increments, 0.5-5 stars)
- [x] Star ratings for authors (half-star increments)
- [x] Basic "What's Next" recommendation based on ratings
- [x] Clean, responsive dark UI

### Phase 2: Smart Recommendations ✅
- [x] Genre/tag analysis from library
- [x] "Because you liked X" reasoning with score explanations
- [x] Series awareness (next book in series priority)
- [x] Currently Listening module with progress tracking
- [x] Context-aware sidebar recommendations (similar books vs. something different)
- [x] Goodreads import for reading history (enhances author ratings)
- [x] Reverse sync to ABS (mark books as read with required rating)
- [x] Media type icons (audiobook/ebook availability)

### Phase 3: Discovery (Hardcover Integration)
- [ ] Connect to Hardcover.app API
- [ ] Import reading history to Hardcover
- [ ] Pull recommendations from Hardcover
- [ ] Non-library book recommendations

### Phase 4: Acquisition
- [ ] Prowlarr integration for availability checking
- [ ] One-click search on indexers
- [ ] Track "want to acquire" list

## Quick Start

```bash
# Clone the repo
git clone https://github.com/pannosuke/nextread.git
cd nextread

# Install dependencies
npm install

# Set up environment
cp .env.example .env.local
# Edit .env.local with your ABS API key

# Run development server
npm run dev
```

## Environment Variables

```env
# Audiobookshelf (Required)
ABS_URL=http://your-audiobookshelf-server:13378
ABS_API_KEY=your-api-key

# Hardcover (Phase 3 - Optional)
HARDCOVER_API_KEY=your-hardcover-token

# Prowlarr (Phase 4 - Optional)
PROWLARR_URL=http://prowlarr:9696
PROWLARR_API_KEY=your-prowlarr-key
```

## Docker

```bash
docker-compose up -d
```

## License

MIT

## Acknowledgments

- [Audiobookshelf](https://www.audiobookshelf.org/) - The excellent self-hosted audiobook server
- [Hardcover](https://hardcover.app/) - Modern book tracking with great API
- [Jellyseerr](https://github.com/Fallenbagel/jellyseerr) - UI inspiration
