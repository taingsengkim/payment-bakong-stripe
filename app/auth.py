from typing import Annotated

import httpx
import jwt
from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.config import Settings

bearer = HTTPBearer(auto_error=False)


class Identity:
    def __init__(self, settings: Settings, http: httpx.AsyncClient):
        self.settings = settings
        self.http = http
        self.keys = {}

    async def verify(self, token: str) -> dict:
        try:
            key_id = jwt.get_unverified_header(token)["kid"]
            if not isinstance(key_id, str) or not key_id:
                raise jwt.InvalidTokenError()
            if key_id not in self.keys:
                response = await self.http.get(self.settings.iam_url + "/oauth2/jwks")
                response.raise_for_status()
                self.keys = {key["kid"]: jwt.PyJWK.from_dict(key) for key in response.json()["keys"]}
            key = self.keys.get(key_id)
            if not key:
                raise jwt.InvalidTokenError()
            claims = jwt.decode(
                token, key.key, algorithms=["RS256"], issuer=self.settings.iam_issuer,
                audience="checkout-web", options={"require": ["exp", "iss", "aud", "sub"]},
            )
            scopes = claims.get("scope", [])
            if isinstance(scopes, str):
                scopes = scopes.split()
            if not isinstance(scopes, list) or "payments" not in scopes:
                raise HTTPException(403, "The payments scope is required.")
            return claims
        except (jwt.PyJWTError, ValueError, KeyError, TypeError):
            raise HTTPException(401, "Invalid or expired access token.") from None
        except httpx.HTTPError:
            raise HTTPException(503, "IAM is unavailable.") from None


async def verified_token(
    request: Request, credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]
) -> str:
    if not credentials:
        if request.app.state.settings.checkout_demo:
            return ""
        raise HTTPException(401, "Sign in to continue.")
    claims = await request.app.state.identity.verify(credentials.credentials)
    request.state.roles = claims.get("roles") or []
    request.state.picture = claims.get("picture")
    return credentials.credentials


AccessToken = Annotated[str, Depends(verified_token)]


def is_product_admin(request: Request) -> bool:
    return request.app.state.settings.product_admin_role in getattr(request.state, "roles", [])


def picture_url(request: Request) -> str | None:
    """The profile picture that IAM includes in the access token."""
    picture = getattr(request.state, "picture", None)
    return picture if isinstance(picture, str) and picture.startswith(("https://", "http://")) else None


async def product_admin(request: Request, token: AccessToken) -> str:
    if not token:
        raise HTTPException(401, "Sign in to continue.")
    if not is_product_admin(request):
        raise HTTPException(403, "Only an administrator can manage products.")
    return token
