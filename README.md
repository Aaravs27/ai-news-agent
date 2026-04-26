# AI News Agent

An AI-powered financial news aggregation and analysis system. Ingests RSS feeds, processes each article with Claude (or a local Ollama model), and surfaces structured, categorized news cards in a real-time React dashboard.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        BROWSER (React)                          │
│                                                                 │
│  ┌──────────────┐   ┌──────────────┐   ┌──────────────────┐   │
│  │   Ticker     │   │  Filter Tabs │   │   NewsCard Grid  │   │
│  └──────────────┘   └──────────────┘   └──────────────────┘   │
│         │                  │                    │               │
│         └──────────────────┴────────────────────┘              │
│                            │ GET /news (every 30s)             │
└────────────────────────────┼────────────────────────────────────┘
                             │
┌────────────────────────────▼────────────────────────────────────┐
│                      FLASK BACKEND (Python)                      │
│                                                                  │
│  ┌──────────────┐   ┌──────────────┐   ┌──────────────────┐    │
│  │ RSS Ingester │──▶│ Deduplicator │──▶│   AI Processor   │    │
│  │ (feedparser) │   │  (MD5 hash)  │   │ (agent.py)       │    │
│  └──────────────┘   └──────────────┘   └────────┬─────────┘    │
│                                                  │              │
│                                         ┌────────▼──────────┐  │
│                                         │  In-Memory Cache  │  │
│                                         └───────────────────┘  │
└──────────────────────────────────────────────────────────────────┘
              │                        │
   ┌──────────▼──────┐      ┌──────────▼──────┐
   │  Anthropic API  │      │  Ollama (local) │
   │  claude-sonnet  │      │  llama3 / any   │
   └─────────────────┘      └─────────────────┘
```

### Data Flow

1. **Ingest** — `feedparser` pulls from 4 RSS feeds (Reuters, CoinDesk, Yahoo Finance, Hacker News)
2. **Deduplicate** — MD5 hash of each article title; seen hashes are skipped
3. **AI Process** — Each new article is sent to Claude (or Ollama fallback) which returns structured JSON
4. **Cache** — Processed items cached in memory with 5-minute TTL; latest 100 items kept
5. **Serve** — React polls `GET /news` every 30 seconds and renders the dashboard

---

## Setup

### Prerequisites

- Python 3.10+
- Node.js 18+
- An Anthropic API key **or** [Ollama](https://ollama.com) installed locally

---

### Backend

```bash
cd backend

# Copy and configure env
cp .env.example .env
# Edit .env — add ANTHROPIC_API_KEY or ensure Ollama is running

# Install dependencies
pip install -r requirements.txt

# Start the server
python app.py
# → Listening on http://localhost:5000
```

If using Ollama instead of the Anthropic API:
```bash
ollama pull llama3   # one-time download
ollama serve         # keep running in background
```

---

### Frontend

```bash
cd frontend
npm install
npm start
# → Opens http://localhost:3000
```

---

## API Reference

### `GET /news`
Returns cached processed news items (refreshes every 5 minutes automatically).

**Response:**
```json
{
  "status": "ok",
  "count": 42,
  "last_updated": "2025-01-15T14:32:00+00:00",
  "items": [
    {
      "id": "a3f8c2d1e4b7...",
      "source": "Reuters Business",
      "title": "Fed signals rate cut amid cooling inflation",
      "link": "https://reuters.com/...",
      "published": "Wed, 15 Jan 2025 14:20:00 GMT",
      "fetched_at": "2025-01-15T14:32:00+00:00",
      "summary": "The Federal Reserve hinted at a potential rate cut as inflation approaches the 2% target.",
      "category": "breaking",
      "caption": "Markets surge as Fed shifts tone — biggest policy signal in months. 📉→📈",
      "hashtags": ["FederalReserve", "RateCut", "Inflation"],
      "confidence": 0.91
    }
  ]
}
```

### `GET /news/refresh`
Forces an immediate re-fetch from all RSS feeds (bypasses TTL cache).

### `GET /health`
Liveness check — returns `{"status": "ok", "timestamp": "..."}`.

---

## Project Structure

```
ai-news-agent/
├── backend/
│   ├── app.py          # Flask routes, RSS ingestion, caching
│   ├── agent.py        # AI processing (Anthropic → Ollama → fallback)
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── package.json
│   └── src/
│       ├── index.js
│       ├── App.js          # Dashboard, filter tabs, countdown timer
│       └── components/
│           └── NewsCard.js # Card UI with confidence bar
└── README.md
```

---

## Design Decisions

| Decision | Rationale |
|---|---|
| **Anthropic API as primary AI** | Reliable, structured JSON output, fast |
| **Ollama as local fallback** | No paid API required for local dev |
| **Static fallback** | System stays functional even without any AI |
| **MD5 deduplication** | Fast, stateless; survives restarts within a session |
| **In-memory cache** | Zero infrastructure for MVP; swap with Redis for production |
| **5-minute cache TTL** | Balances freshness with rate limits and cost |
| **Per-feed cap of 10 items** | Avoids AI processing cost spikes on startup |
| **feedparser** | Battle-tested, handles malformed RSS gracefully |

---

## Extending the System

### Add a new RSS feed
In `app.py`, add an entry to `RSS_FEEDS`:
```python
{"name": "Bloomberg", "url": "https://feeds.bloomberg.com/markets/news.rss"},
```

### Add a new data source (e.g., X/Twitter, Kalshi)
Create a new ingestion function that returns the same shape:
```python
{"source": str, "title": str, "content": str, "link": str, "published": str}
```
Then append its results to `raw_entries` in `_fetch_and_process()`.

### Persist the cache across restarts
Replace the `_cache` dict with SQLite writes, or swap in Redis with `flask-caching`.
