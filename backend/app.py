"""
app.py — Flask backend for the AI News Agent.

Endpoints:
  GET /news          — return all processed news items
  GET /news/refresh  — force a fresh fetch + process cycle
  GET /health        — liveness check
"""

import hashlib
import logging
import time
from datetime import datetime, timezone

import feedparser
from flask import Flask, jsonify
from flask_cors import CORS

from agent import process_item
from image_gen import generate_image

# ── Logging ───────────────────────────────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)

# ── Flask app ─────────────────────────────────────────────────────────────────
app = Flask(__name__)
CORS(app)

# ── RSS feed sources ──────────────────────────────────────────────────────────
RSS_FEEDS = [
    {
        "name": "Reuters Business",
        "url": "https://feeds.reuters.com/reuters/businessNews",
    },
    {
        "name": "CoinDesk",
        "url": "https://www.coindesk.com/arc/outboundfeeds/rss/",
    },
    {
        "name": "Yahoo Finance",
        "url": "https://finance.yahoo.com/news/rssindex",
    },
    {
        "name": "Hacker News",
        "url": "https://hnrss.org/frontpage",
    },
]

# ── Simple in-process cache ───────────────────────────────────────────────────
_cache: dict = {
    "items": [],
    "seen_hashes": set(),
    "last_fetched": 0,
}
CACHE_TTL = 300  # seconds (5 minutes)


# ── Helpers ───────────────────────────────────────────────────────────────────

def _md5(text: str) -> str:
    return hashlib.md5(text.encode("utf-8")).hexdigest()


def _parse_feed(feed_meta: dict) -> list[dict]:
    """Fetch and parse one RSS feed; return raw entry dicts."""
    try:
        parsed = feedparser.parse(feed_meta["url"])
        entries = []
        for entry in parsed.entries[:1]:  # cap per feed
            title = entry.get("title", "").strip()
            content = (
                entry.get("summary", "")
                or entry.get("description", "")
                or ""
            ).strip()
            link = entry.get("link", "")
            if not title:
                continue
            entries.append(
                {
                    "source": feed_meta["name"],
                    "title": title,
                    "content": content,
                    "link": link,
                    "published": entry.get("published", ""),
                }
            )
        logger.info("Fetched %d entries from %s", len(entries), feed_meta["name"])
        return entries
    except Exception as exc:
        logger.error("Failed to fetch %s: %s", feed_meta["name"], exc)
        return []


def _fetch_and_process(force: bool = False) -> list[dict]:
    """
    Return cached items or refresh if TTL expired / forced.
    New items are deduplicated and processed via AI.
    """
    now = time.time()
    if not force and now - _cache["last_fetched"] < CACHE_TTL:
        return _cache["items"]

    logger.info("Refreshing news feed cache…")
    raw_entries: list[dict] = []
    for feed in RSS_FEEDS:
        raw_entries.extend(_parse_feed(feed))

    new_items = []
    for entry in raw_entries:
        h = _md5(entry["title"])
        if h in _cache["seen_hashes"]:
            continue
        _cache["seen_hashes"].add(h)

        try:
            ai_result = process_item(entry["title"], entry["content"])
        except Exception as exc:
            logger.error("AI processing error for '%s': %s", entry["title"][:60], exc)
            ai_result = {
                "summary": entry["title"],
                "category": "analysis",
                "caption": entry["title"][:150],
                "hashtags": ["news"],
                "confidence": 0.0,
            }

        image_url = generate_image({**entry, **ai_result})
        new_items.append(
            {
                "id": h,
                "source": entry["source"],
                "title": entry["title"],
                "link": entry["link"],
                "published": entry["published"],
                "fetched_at": datetime.now(timezone.utc).isoformat(),
                **ai_result,
                "image_url": image_url,
            }
        )

    # Prepend new items, keep latest 100
    _cache["items"] = (new_items + _cache["items"])[:100]
    _cache["last_fetched"] = now

    logger.info(
        "Cache updated: %d new items, %d total", len(new_items), len(_cache["items"])
    )
    return _cache["items"]


# ── Routes ────────────────────────────────────────────────────────────────────

@app.route("/health")
def health():
    return jsonify({"status": "ok", "timestamp": datetime.now(timezone.utc).isoformat()})


@app.route("/news")
def get_news():
    try:
        items = _fetch_and_process()
        return jsonify(
            {
                "status": "ok",
                "count": len(items),
                "last_updated": datetime.fromtimestamp(
                    _cache["last_fetched"], tz=timezone.utc
                ).isoformat()
                if _cache["last_fetched"]
                else None,
                "items": items,
            }
        )
    except Exception as exc:
        logger.exception("Error in /news: %s", exc)
        return jsonify({"status": "error", "message": str(exc)}), 500


@app.route("/news/refresh")
def refresh_news():
    try:
        items = _fetch_and_process(force=True)
        return jsonify(
            {
                "status": "ok",
                "message": "Cache refreshed",
                "count": len(items),
            }
        )
    except Exception as exc:
        logger.exception("Error in /news/refresh: %s", exc)
        return jsonify({"status": "error", "message": str(exc)}), 500


# ── Entrypoint ────────────────────────────────────────────────────────────────

if __name__ == "__main__":
    # Warm the cache on startup
    _fetch_and_process()
    app.run(host="0.0.0.0", port=5000, debug=False)