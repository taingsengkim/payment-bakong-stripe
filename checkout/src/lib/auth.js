import { exchangeCode, getLoginConfig } from "./api";
import { setToken } from "./session";
import { readJson, writeJson } from "./storage";

// IAM only accepts this exact callback address, so it stays the same for every page.
const callbackUrl = () => location.origin + import.meta.env.BASE_URL;

const encode = (bytes) =>
  btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");

/** Starts OAuth authorization code sign-in with PKCE and returns to `destination` afterwards. */
export async function signIn(destination) {
  const { issuer } = await getLoginConfig();
  const verifier = encode(crypto.getRandomValues(new Uint8Array(48)));
  const state = crypto.randomUUID();
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  writeJson("pkce", { state, verifier, destination });
  const params = new URLSearchParams({
    client_id: "checkout-web",
    response_type: "code",
    scope: "openid profile payments",
    redirect_uri: callbackUrl(),
    code_challenge_method: "S256",
    code_challenge: encode(new Uint8Array(digest)),
    state,
  });
  location.assign(issuer + "/oauth2/authorize?" + params);
}

/** Exchanges the code from IAM for an access token and returns the page to open next. */
export async function completeSignIn(params) {
  const saved = readJson("pkce", null);
  sessionStorage.removeItem("pkce");
  const code = params.get("code");
  if (!saved || !code || saved.state !== params.get("state")) {
    throw new Error("Sign-in expired. Try again.");
  }
  const { access_token: token } = await exchangeCode({
    code, verifier: saved.verifier, redirect_uri: callbackUrl(),
  });
  setToken(token);
  return saved.destination || "/";
}

export function signOut() {
  // Also clears the cart and order details, so the next person on this browser starts fresh.
  sessionStorage.clear();
  location.assign(import.meta.env.BASE_URL);
}
