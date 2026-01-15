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

- **Frontend**: Next.js with TypeScript, Tailwind CSS
- **Backend**: Node.js/Express API
- **Database**: SQLite (ratings, preferences, cache)
- **Integrations**:
  - Audiobookshelf API (primary library source)
  - Hardcover.app GraphQL API (future: discovery/recommendations)
- **Deployment**: Docker Compose

## Features

### Phase 1: Core (MVP)
- [ ] Connect to Audiobookshelf via API
- [ ] Display unread books from library
- [ ] Star ratings for books (1-5 stars)
- [ ] Star ratings for authors (1-5 stars)
- [ ] Basic "What's Next" recommendation based on ratings
- [ ] Clean, responsive dark UI

### Phase 2: Smart Recommendations
- [ ] Genre/tag analysis from library
- [ ] "Because you liked X" reasoning
- [ ] Series awareness (next book in series priority)
- [ ] Reading history analysis (pace, preferences)

### Phase 3: Discovery (Hardcover Integration)
- [ ] Connect to Hardcover.app API
- [ ] Import reading history to Hardcover
- [ ] Pull recommendations from Hardcover
- [ ] Check availability on AudiobookBay via Prowlarr

### Phase 4: Acquisition
- [ ] Prowlarr integration for availability checking
- [ ] One-click search on indexers
- [ ] Track "want to acquire" list

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        NextRead                              │
├─────────────────────────────────────────────────────────────┤
│  Frontend (Next.js)                     Port: 3000           │
│  ├─ Dashboard / "What's Next"                               │
│  ├─ Library Browser                                         │
│  ├─ Book Detail + Rating                                    │
│  └─ Author Detail + Rating                                  │
├─────────────────────────────────────────────────────────────┤
│  Backend API (Express)                  Port: 3001           │
│  ├─ /api/library - Cached ABS data                          │
│  ├─ /api/ratings - Book/Author ratings                      │
│  ├─ /api/recommendations - What's next engine               │
│  └─ /api/sync - Sync with ABS                               │
├─────────────────────────────────────────────────────────────┤
│  SQLite Database                                             │
│  ├─ books (cached from ABS)                                 │
│  ├─ authors (cached from ABS)                               │
│  ├─ book_ratings (user ratings)                             │
│  ├─ author_ratings (user ratings)                           │
│  └─ reading_history (progress snapshots)                    │
├─────────────────────────────────────────────────────────────┤
│  External Integrations                                       │
│  ├─ Audiobookshelf API (your server)                        │
│  ├─ Hardcover GraphQL API (Phase 3)                         │
│  └─ Prowlarr API (Phase 4)                                  │
└─────────────────────────────────────────────────────────────┘
```

## Configuration

Environment variables (`.env`):

```env
# Audiobookshelf
ABS_URL=http://your-audiobookshelf-server:13378
ABS_API_KEY=your-api-key

# Hardcover (Phase 3)
HARDCOVER_API_KEY=your-hardcover-token

# Prowlarr (Phase 4)
PROWLARR_URL=http://prowlarr:9696
PROWLARR_API_KEY=your-prowlarr-key

# App
PORT=3000
DATABASE_PATH=./data/nextread.db
```

## Recommendation Algorithm (v1)

The "What's Next" algorithm weighs several factors:

| Factor | Weight | Description |
|--------|--------|-------------|
| Book Rating | 30% | Higher rated books in backlog surface first |
| Author Rating | 25% | Prefer authors you've rated highly |
| Genre Match | 20% | Based on genres of your 4-5 star books |
| Recency | 15% | Recently added books get slight boost |
| Series | 10% | Next book in a series you're reading |

Books you already own (in ABS) are **always prioritized** over discovery suggestions.

## Development

```bash
# Clone the repo
git clone https://github.com/yourusername/nextread.git
cd nextread

# Install dependencies
npm install

# Set up environment
cp .env.example .env
# Edit .env with your API keys

# Run development
npm run dev

# Build for production
docker-compose up -d
```

## Docker Compose

```yaml
version: '3.8'
services:
  nextread:
    build: .
    ports:
      - "3000:3000"
    environment:
      - ABS_URL=${ABS_URL}
      - ABS_API_KEY=${ABS_API_KEY}
    volumes:
      - ./data:/app/data
    restart: unless-stopped
```

## License

MIT

## Acknowledgments

- [Audiobookshelf](https://www.audiobookshelf.org/) - The excellent self-hosted audiobook server
- [Hardcover](https://hardcover.app/) - Modern book tracking with great API
- [Jellyseerr](https://github.com/Fallenbagel/jellyseerr) - UI inspiration
