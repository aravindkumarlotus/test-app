import logging
import time
from typing import Optional

import redis as _redis

from app.core.config import REDIS_URL

logger = logging.getLogger("hibacu.redis")

_client: Optional[_redis.Redis] = None


def get_redis() -> Optional[_redis.Redis]:
    """Return a Redis client, creating one lazily. Returns None on failure."""
    global _client
    if _client is not None:
        return _client
    try:
        _client = _redis.from_url(REDIS_URL, decode_responses=True)
        _client.ping()
        logger.info("Redis connected successfully")
        return _client
    except Exception as exc:
        logger.warning("Redis unavailable – running without cache: %s", exc)
        return None


def is_redis_available() -> bool:
    """Check if Redis is available."""
    r = get_redis()
    if r is None:
        return False
    try:
        r.ping()
        return True
    except Exception:
        return False


# ---------------------------------------------------------------------------
# Token blacklist helpers
# ---------------------------------------------------------------------------

def blacklist_token(jti: str, ttl_seconds: int = 604800) -> None:
    """Add a token JTI to the blacklist with a TTL (default 7 days)."""
    r = get_redis()
    if r:
        r.setex(f"bl:{jti}", ttl_seconds, "1")


def is_token_blacklisted(jti: str) -> bool:
    """Check if a token JTI is blacklisted."""
    r = get_redis()
    if r:
        return r.exists(f"bl:{jti}") == 1
    return False


# ---------------------------------------------------------------------------
# Login attempt tracking (brute-force protection)
# ---------------------------------------------------------------------------

def record_login_attempt(ip: str) -> int:
    """Record a failed login attempt and return current count."""
    r = get_redis()
    if not r:
        return 0
    key = f"login:{ip}"
    pipe = r.pipeline()
    pipe.incr(key)
    pipe.expire(key, 900)
    results = pipe.execute()
    return int(results[0])


def clear_login_attempts(ip: str) -> None:
    """Clear login attempts after successful login."""
    r = get_redis()
    if r:
        r.delete(f"login:{ip}")


# ---------------------------------------------------------------------------
# Rate-limiting helper
# ---------------------------------------------------------------------------

def check_rate_limit(key: str, max_requests: int = 30, window: int = 60) -> bool:
    """
    Return True if within limit, False if exceeded.
    Uses a sliding-window counter in Redis.
    """
    r = get_redis()
    if not r:
        return True
    full_key = f"rl:{key}"
    current = r.get(full_key)
    if current is None:
        r.setex(full_key, window, 1)
        return True
    current_val = int(str(current) if current else 0)  # type: ignore[arg-type]
    if current_val >= max_requests:
        return False
    r.incr(full_key)
    return True


def is_rate_limited(key: str, max_requests: int, window: int) -> bool:
    """
    Return True if rate limit exceeded, False if within limit.
    Always returns False if Redis is unavailable (fail open for non-auth endpoints).
    """
    r = get_redis()
    if not r:
        return False
    full_key = f"rl:{key}"
    try:
        pipe = r.pipeline()
        pipe.incr(full_key)
        pipe.expire(full_key, window)
        results = pipe.execute()
        count = int(results[0])
        return count > max_requests
    except Exception:
        return False
