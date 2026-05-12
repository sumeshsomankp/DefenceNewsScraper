import logging
import os

from supabase import create_client, Client

logger = logging.getLogger(__name__)

_client: Client | None = None


def get_client() -> Client:
    global _client
    if _client is None:
        url = os.environ["SUPABASE_URL"]
        key = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
        _client = create_client(url, key)
    return _client


def upsert_articles(articles: list[dict]) -> int:
    if not articles:
        return 0
    client = get_client()
    # on_conflict=url means duplicate URLs are ignored (no overwrite)
    result = (
        client.table("articles")
        .upsert(articles, on_conflict="url", ignore_duplicates=True)
        .execute()
    )
    inserted = len(result.data) if result.data else 0
    logger.info("Upserted %d articles", inserted)
    return inserted
