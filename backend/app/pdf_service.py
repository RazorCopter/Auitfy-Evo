"""Bounded PDF rendering and escaping for all user-provided paragraph text."""
import asyncio
import functools
import threading
import unicodedata
from html import escape
from fastapi import HTTPException

_render_lock = threading.RLock()
_slots = asyncio.Semaphore(2)


# I font standard del PDF hanno solo i caratteri Windows-1252: gli altri escono come quadratini neri.
_REPLACEMENTS = str.maketrans({
    "\u2010": "-", "\u2011": "-", "\u2012": "-", "\u2015": "-", "\u2212": "-",
    "\u2007": " ", "\u2009": " ", "\u200a": " ", "\u202f": " ",
    "\u200b": "", "\u2060": "", "\ufeff": "",
    "\u2192": "->", "\u2190": "<-", "\u2265": ">=", "\u2264": "<=", "\u2248": "~",
    "\u2713": "sì", "\u2714": "sì", "\u25cf": "•", "\u25aa": "•",
})


def printable(text):
    """Testo ridotto ai caratteri che il PDF sa disegnare."""
    text = unicodedata.normalize("NFC", str(text)).translate(_REPLACEMENTS)
    result = []
    for char in text:
        try:
            char.encode("cp1252")
        except UnicodeEncodeError:
            char = unicodedata.normalize("NFKD", char).encode("cp1252", "ignore").decode("cp1252")
        result.append(char)
    return "".join(result)


def xml_text(value):
    text = "" if value is None else printable(value)
    text = "".join(c for c in text if ord(c) >= 32 or c in "\t\n\r")
    return escape(text, quote=False).replace("\n", "<br/>")


def serialized_pdf(function):
    @functools.wraps(function)
    def render(*args, **kwargs):
        # Matplotlib fonts/layout still share caches even with isolated Figure objects.
        with _render_lock:
            return function(*args, **kwargs)
    return render


async def render_pdf(function, *args, **kwargs):
    try:
        await asyncio.wait_for(_slots.acquire(), timeout=5)
    except asyncio.TimeoutError as exc:
        raise HTTPException(503, "Generazione PDF occupata: riprovare tra poco", headers={"Retry-After": "5"}) from exc
    task = asyncio.create_task(asyncio.to_thread(function, *args, **kwargs))
    try:
        return await asyncio.shield(task)
    except asyncio.CancelledError:
        # A Python thread cannot be cancelled; retain the slot until it finishes.
        await task
        raise
    finally:
        _slots.release()
