import logging
import re
from dataclasses import dataclass
from datetime import datetime, timezone
from time import mktime

import feedparser
import httpx
from bs4 import BeautifulSoup

logger = logging.getLogger(__name__)

FETCH_TIMEOUT = 30
USER_AGENT = "DefenceScraper/1.0 (RSS reader; contact via GitHub)"
SUMMARY_MAX_CHARS = 400


@dataclass
class Article:
    title: str
    url: str
    summary: str | None
    source_name: str
    published_at: datetime | None


def _strip_html(raw: str) -> str:
    text = BeautifulSoup(raw, "lxml").get_text(separator=" ")
    return re.sub(r"\s+", " ", text).strip()


def _truncate(text: str, max_chars: int) -> str:
    if len(text) <= max_chars:
        return text
    cut = text[:max_chars].rsplit(" ", 1)[0]
    return cut + "…"


def _parse_date(entry) -> datetime | None:
    if hasattr(entry, "published_parsed") and entry.published_parsed:
        return datetime.fromtimestamp(mktime(entry.published_parsed), tz=timezone.utc)
    if hasattr(entry, "updated_parsed") and entry.updated_parsed:
        return datetime.fromtimestamp(mktime(entry.updated_parsed), tz=timezone.utc)
    return None


def _extract_summary(entry) -> str | None:
    raw = None
    if hasattr(entry, "summary") and entry.summary:
        raw = entry.summary
    elif hasattr(entry, "description") and entry.description:
        raw = entry.description
    if not raw:
        return None
    return _truncate(_strip_html(raw), SUMMARY_MAX_CHARS) or None


def fetch(source: dict) -> list[Article]:
    name = source["name"]
    url = source["rss_url"]
    try:
        response = httpx.get(
            url,
            timeout=FETCH_TIMEOUT,
            follow_redirects=True,
            headers={"User-Agent": USER_AGENT},
        )
        response.raise_for_status()
    except httpx.HTTPError as exc:
        logger.error("Failed to fetch %s (%s): %s", name, url, exc)
        return []

    feed = feedparser.parse(response.text)
    if feed.bozo and not feed.entries:
        logger.warning("Feed parse issue for %s: %s", name, feed.bozo_exception)
        return []

    articles = []
    for entry in feed.entries:
        link = getattr(entry, "link", None)
        title = getattr(entry, "title", None)
        if not link or not title:
            continue
        articles.append(
            Article(
                title=_strip_html(title).strip(),
                url=link.strip(),
                summary=_extract_summary(entry),
                source_name=name,
                published_at=_parse_date(entry),
            )
        )

    logger.info("Fetched %d articles from %s", len(articles), name)
    return articles
