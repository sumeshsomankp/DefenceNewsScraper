import logging
import os
import sys
from pathlib import Path

import yaml

from db.client import upsert_articles
from scrapers.rss import fetch

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    datefmt="%Y-%m-%dT%H:%M:%S",
)
logger = logging.getLogger(__name__)

CONFIG_PATH = Path(__file__).parent / "config" / "sources.yaml"


def load_sources() -> list[dict]:
    with open(CONFIG_PATH) as f:
        config = yaml.safe_load(f)
    return [s for s in config["sources"] if s.get("enabled", True)]


def article_to_dict(article) -> dict:
    return {
        "title": article.title,
        "url": article.url,
        "summary": article.summary,
        "source_name": article.source_name,
        "published_at": article.published_at.isoformat() if article.published_at else None,
    }


def main():
    sources = load_sources()
    logger.info("Loaded %d enabled sources", len(sources))

    all_articles = []
    for source in sources:
        articles = fetch(source)
        all_articles.extend(articles)

    if not all_articles:
        logger.warning("No articles fetched — check source URLs or network access")
        sys.exit(0)

    rows = [article_to_dict(a) for a in all_articles]
    inserted = upsert_articles(rows)
    logger.info("Done. %d new articles stored out of %d fetched", inserted, len(rows))


if __name__ == "__main__":
    main()
