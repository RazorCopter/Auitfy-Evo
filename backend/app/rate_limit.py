"""Chiavi per i limiti di richieste: un contatore per computer e uno per account."""
import ipaddress

from fastapi import HTTPException, Request
from limits import parse
from limits.storage import MemoryStorage
from limits.strategies import FixedWindowRateLimiter
from slowapi.util import get_remote_address

_LOGIN_PER_ACCOUNT = parse("30/minute")
_account_limiter = FixedWindowRateLimiter(MemoryStorage())


def client_address(request: Request) -> str:
    """Indirizzo reale del client.

    X-Real-IP è impostato da Nginx (che sovrascrive quello del client) ed è accettato
    solo se la connessione arriva dalla rete interna, cioè dal container Nginx.
    """
    peer = get_remote_address(request)
    try:
        if not ipaddress.ip_address(peer).is_private:
            return peer
        return str(ipaddress.ip_address(request.headers.get("x-real-ip", "").strip()))
    except ValueError:
        return peer


def limit_login_account(username: str) -> None:
    """Limita i tentativi sullo stesso account anche se provengono da più computer."""
    if not _account_limiter.hit(_LOGIN_PER_ACCOUNT, username.strip().lower()):
        raise HTTPException(429, "Troppi tentativi di accesso per questo account: riprova tra un minuto.")
