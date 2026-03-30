"""Input sanitization utilities for XSS prevention."""

import re
import html
from typing import Any

BLOCKED_TAGS = frozenset({
    "script", "style", "iframe", "object", "embed", "form", "input",
    "button", "select", "textarea", "svg", "math", "link", "meta",
})

BLOCKED_ATTRS = frozenset({
    "onload", "onerror", "onclick", "onmouseover", "onfocus", "onblur",
    "onchange", "onsubmit", "onkeydown", "onkeyup", "onkeypress",
    "style", "class", "id", "data-",
})

BLOCKED_PROTOCOLS = frozenset({"javascript", "data", "vbscript"})


def sanitize_html(text: str) -> str:
    """
    Basic HTML sanitization - strips dangerous tags and attributes.
    Use bleach library in production for comprehensive sanitization.
    """
    if not text:
        return ""
    
    text = html.escape(text)
    
    text = re.sub(
        r'<script[^>]*>.*?</script>',
        '',
        text,
        flags=re.IGNORECASE | re.DOTALL
    )
    text = re.sub(
        r'<style[^>]*>.*?</style>',
        '',
        text,
        flags=re.IGNORECASE | re.DOTALL
    )
    text = re.sub(
        r'<iframe[^>]*>.*?</iframe>',
        '',
        text,
        flags=re.IGNORECASE | re.DOTALL
    )
    text = re.sub(
        r'javascript:',
        '',
        text,
        flags=re.IGNORECASE
    )
    text = re.sub(
        r'data:',
        '',
        text,
        flags=re.IGNORECASE
    )
    
    return text.strip()


def sanitize_text(text: str, max_length: int = 10000) -> str:
    """
    Sanitize plain text input for safe storage and display.
    Removes or escapes potentially dangerous content.
    """
    if not text:
        return ""
    
    text = html.escape(text)
    
    text = re.sub(r'<[^>]+>', '', text)
    
    text = re.sub(r'[\x00-\x08\x0b-\x0c\x0e-\x1f\x7f]', '', text)
    
    text = text[:max_length]
    
    return text.strip()


def sanitize_search_query(query: str) -> str:
    """Sanitize search queries to prevent injection."""
    if not query:
        return ""
    
    query = query.strip()
    query = re.sub(r'[^\w\s\u0900-\u097F\u0D00-\u0D7F-]', '', query)
    
    return query[:200]


def validate_content_type(content_type: str, allowed_types: frozenset) -> bool:
    """Validate that content type is in allowed list."""
    return content_type.lower() in allowed_types
