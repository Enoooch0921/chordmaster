"""Bridge FastMCP's consent and PKCE flow to the same GoTrue login as the app."""
import base64
import hashlib
import hmac
import json
from time import time
from uuid import UUID
from urllib.parse import urlencode

import httpx
from fastmcp.server.auth import AccessToken, OAuthProxy, TokenVerifier
from joserfc.errors import JoseError
from mcp.server.auth.provider import AuthorizeError, TokenError
from starlette.responses import HTMLResponse, RedirectResponse

SCOPE = "chordmaster.read"
SCORE = "chordmaster.score.draft"
ARRANGE = "chordmaster.setlist.propose"
PROJECT = "chordmaster.project.propose"
OPTIONAL_SCOPES = {
    SCORE: "提交譜面草稿至有權管理的個人或團隊歌曲庫",
    ARRANGE: "提出歌單編排及演出調與速度的變更",
    PROJECT: "提出建立專案與修改專案的變更",
}
SCOPES = [SCOPE, *OPTIONAL_SCOPES]

# The client sees a revocable FastMCP reference. GoTrue's short-lived access
# token stays on the server and is refreshed on demand, even after a long idle.
MCP_ACCESS_SECONDS = 35 * 24 * 60 * 60
MCP_REFRESH_SECONDS = 365 * 24 * 60 * 60


def connection_mac(actor, session_id, client_id, name, scopes, issued_at, key):
    # The database verifies this same versioned, unambiguous UTF-8 message.
    message = ":".join(("chordmaster-connection-v1", actor, session_id.encode().hex(), client_id.encode().hex(),
                        name.encode().hex(), ",".join(sorted(scopes)), str(issued_at)))
    return hmac.digest(key, message.encode(), "sha256").hex()


class SessionVerifier(TokenVerifier):
    def __init__(self, auth_backend, public_key):
        super().__init__(required_scopes=[SCOPE])
        self.auth_backend = auth_backend
        self.public_key = public_key

    async def verify_token(self, token):
        # This verifier only receives upstream tokens from the OAuth proxy's
        # encrypted store. Clients present an audience-bound MCP token instead.
        try:
            async with httpx.AsyncClient(timeout=8) as client:
                response = await client.get(f"{self.auth_backend}/user", headers={
                    "apikey": self.public_key, "Authorization": f"Bearer {token}",
                })
            user = response.json() if response.status_code == 200 else None
        except (httpx.HTTPError, ValueError):
            return None
        if not isinstance(user, dict) or not user.get("id") or user.get("role") != "authenticated" or user.get("is_anonymous"):
            return None
        # GoTrue has just verified this exact token. A session_id, unlike a
        # rotating JWT's jti, remains stable when the proxy refreshes the session.
        try:
            part = token.split(".")[1]
            claims = json.loads(base64.urlsafe_b64decode(part + "=" * (-len(part) % 4)))
            session_id = str(UUID(claims["session_id"]))
        except (ValueError, IndexError, KeyError, TypeError, AttributeError):
            return None
        return AccessToken(token=token, client_id="chordmaster", subject=user["id"],
                           scopes=[SCOPE], claims={"session_id": session_id})


class SessionExchange:
    def __init__(self, public_key):
        self.http = httpx.AsyncClient(headers={"apikey": public_key}, timeout=10)

    async def exchange(self, url, grant, body):
        try:
            response = await self.http.post(url, params={"grant_type": grant}, json=body)
            response.raise_for_status()
            data = response.json()
            # GoTrue also returns the user profile and may include Google tokens.
            pair = {key: data[key] for key in ("access_token", "refresh_token", "expires_in", "token_type")}
            # Without a duration FastMCP retains the original refresh deadline
            # across rotations. Renew the window on each successful exchange.
            if pair["refresh_token"]:
                lifetime = int(data.get("refresh_expires_in", MCP_REFRESH_SECONDS))
                if lifetime <= 0:
                    raise ValueError("Expired upstream refresh token")
                pair["refresh_expires_in"] = min(lifetime, MCP_REFRESH_SECONDS)
            return pair
        except (httpx.HTTPError, ValueError, KeyError, TypeError):
            raise ValueError("ChordMaster sign-in expired or was declined.") from None

    async def fetch_token(self, *, url, code, code_verifier, **_):
        return await self.exchange(url, "pkce", {"auth_code": code, "code_verifier": code_verifier})

    async def refresh_token(self, *, url, refresh_token, **_):
        return await self.exchange(url, "refresh_token", {"refresh_token": refresh_token})

    async def aclose(self):
        await self.http.aclose()


class ChordMasterAuth(OAuthProxy):
    def __init__(self, *, origin, backend, public_auth, public_key, signing_key, connection_key,
                 auth_backend=None, **options):
        self.public_key = public_key
        self.backend = backend
        auth_backend = auth_backend or f"{backend}/auth/v1"
        if len(connection_key) != 32:
            raise ValueError("MCP_CONNECTION_KEY must contain 32 random bytes.")
        self.connection_key = connection_key
        self.callback_url = f"{origin}/auth/callback"
        super().__init__(
            base_url=origin, upstream_authorization_endpoint=f"{public_auth}/auth/v1/authorize",
            upstream_token_endpoint=f"{auth_backend}/token", upstream_client_id="chordmaster",
            token_verifier=SessionVerifier(auth_backend, public_key), jwt_signing_key=signing_key,
            valid_scopes=SCOPES, forward_pkce=True, forward_resource=False,
            fastmcp_access_token_expiry_seconds=MCP_ACCESS_SECONDS,
            token_expiry_threshold_seconds=60,
            require_authorization_consent=True, **options,
        )

    async def authorize(self, client, params):
        if params.scopes and SCOPE not in params.scopes:
            raise AuthorizeError("invalid_scope", f"Include {SCOPE} with optional proposal scopes.")
        return await super().authorize(client, params)

    async def _show_consent_page(self, request):
        response = await super()._show_consent_page(request)
        if not isinstance(response, HTMLResponse) or response.status_code != 200:
            return response
        txn = await self._transaction_store.get(key=request.query_params["txn_id"])
        if not txn:
            return HTMLResponse("授權已到期，請重新連線。", status_code=400)
        boxes = "".join(
            f'<label style="display:flex;gap:.6em;align-items:center;min-height:44px">'
            f'<input type="checkbox" autocomplete="off" name="grant_scope" value="{scope}"> {label}</label>'
            for scope, label in OPTIONAL_SCOPES.items() if scope in txn.scopes
        )
        permissions = '<p lang="zh-Hant">允許此 AI 讀取你有權查看的歌單與歌曲。</p>'
        if boxes:
            permissions += ('<fieldset lang="zh-Hant" style="text-align:start;margin-block:1rem;padding:.75rem">'
                            '<legend>額外授權（選填）</legend>' + boxes +
                            '<p>團隊資料的變更須具備該團隊的擁有者或管理員權限。'
                            '儲存前，你會在 ChordMaster 檢查並確認每筆變更。</p></fieldset>')
        marker = b'<div class="button-group">'
        response.body = response.body.replace(marker, permissions.encode() + marker, 1)
        response.headers["content-length"] = str(len(response.body))
        return response

    async def _submit_consent(self, request):
        # Let the SDK validate the transaction, CSRF, and browser cookie before
        # any mutation. The callback needs the binding cookie in this response.
        form = await request.form()
        response = await super()._submit_consent(request)
        if isinstance(response, RedirectResponse) and form.get("action") == "approve":
            txn_id = str(form["txn_id"])
            txn = await self._transaction_store.get(key=txn_id)
            if not txn:
                return HTMLResponse("授權已到期，請重新連線。", status_code=400)
            selected = set(form.getlist("grant_scope"))
            txn.scopes = [s for s in txn.scopes if s == SCOPE or (s in OPTIONAL_SCOPES and s in selected)]
            await self._transaction_store.put(key=txn_id, value=txn, ttl=15 * 60)
        return response

    async def exchange_authorization_code(self, client, authorization_code):
        issued = await super().exchange_authorization_code(client, authorization_code)
        # Save the original consent before a valid refresh can narrow its scopes.
        if await self.load_access_token(issued.access_token) is None:
            raise TokenError("invalid_grant", "ChordMaster could not verify this connection. Sign in again.")
        return issued

    async def exchange_refresh_token(self, client, refresh_token, scopes):
        if SCOPE not in scopes:
            raise TokenError("invalid_scope", f"Include {SCOPE} when refreshing the connection.")
        return await super().exchange_refresh_token(client, refresh_token, scopes)

    async def load_access_token(self, token):
        session = await super().load_access_token(token)
        if session is None:
            return None
        # The upstream GoTrue login supplies identity only. Downstream scopes
        # and client ID must come from the signed, audience-bound access grant.
        try:
            grant = self.jwt_issuer.verify_token(token)
            cid = grant["client_id"]
            scopes = list(dict.fromkeys(s for s in grant["scope"].split() if s in SCOPES))
            if SCOPE not in scopes or not cid:
                return None
            client = await self.get_client(cid)
            name = (getattr(client, "client_name", None) or cid)[:200]
            session_id = session.claims["session_id"]
            actor = str(UUID(session.subject))
            issued_at = int(time())
            mac = connection_mac(actor, session_id, cid, name, scopes, issued_at, self.connection_key)
            async with httpx.AsyncClient(timeout=8) as http:
                checked = await http.post(f"{self.backend}/rest/v1/rpc/mcp_check_connection",
                    headers={"apikey": self.public_key, "Authorization": f"Bearer {session.token}"},
                    json={"p_client_id": cid, "p_client_name": name, "p_connection_id": session_id,
                          "p_scopes": scopes, "p_issued_at": issued_at, "p_mac": mac})
            eligibility = checked.json() if checked.status_code == 200 else None
            if not isinstance(eligibility, dict) or type(eligibility.get("write_enabled")) is not bool:
                return None
            if not eligibility["write_enabled"]:
                scopes = [SCOPE]
            return session.model_copy(update={"client_id": cid, "scopes": scopes})
        except (httpx.HTTPError, JoseError, ValueError, KeyError, TypeError):
            return None

    def _create_upstream_oauth_client(self):
        return SessionExchange(self.public_key)

    def _build_upstream_authorize_url(self, txn_id, transaction):
        # GoTrue owns OAuth state with Google. It preserves our transaction in
        # redirect_to. FastMCP verifies its browser cookie before exchanging code.
        verifier = transaction["proxy_code_verifier"]
        challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=")
        params = {
            "provider": "google", "prompt": "select_account",
            "redirect_to": self.callback_url + "?" + urlencode({"state": txn_id}),
            "code_challenge": challenge.decode(), "code_challenge_method": "s256",
        }
        return self._upstream_authorization_endpoint + "?" + urlencode(params)
