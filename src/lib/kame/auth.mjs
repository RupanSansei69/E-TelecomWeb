// Kame ERP Chile (documentación Postman anterior; confirmar versión contratada).
// Este módulo solo se debe importar desde servidor o scripts Node.
const TOKEN_URL = "https://api.kameone.cl/oauth/token";
const AUDIENCE = "https://api.kameone.cl/api";

export class KameAuthError extends Error {
  constructor(code, status) {
    super(code);
    this.name = "KameAuthError";
    this.code = code;
    this.status = status;
  }
}

export function createKameAuth({
  env = process.env,
  fetchImpl = globalThis.fetch,
  now = Date.now,
} = {}) {
  let cached;
  let pending;

  async function requestToken() {
    const clientId = env.KAME_CLIENT_ID?.trim();
    const clientSecret = env.KAME_CLIENT_SECRET;
    if (!clientId || !clientSecret?.trim()) {
      throw new KameAuthError("KAME_CREDENTIALS_MISSING");
    }
    let response;
    try {
      response = await fetchImpl(TOKEN_URL, {
        method: "POST",
        redirect: "error",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          client_id: clientId,
          client_secret: clientSecret,
          audience: AUDIENCE,
          grant_type: "client_credentials",
        }),
        signal: AbortSignal.timeout(10000),
      });
    } catch {
      throw new KameAuthError("KAME_AUTH_UNREACHABLE");
    }
    if (!response.ok) throw new KameAuthError("KAME_AUTH_HTTP_ERROR", response.status);
    let body;
    try { body = await response.json(); }
    catch { throw new KameAuthError("KAME_AUTH_INVALID_RESPONSE"); }
    if (typeof body?.access_token !== "string" || !body.access_token.trim() ||
        String(body.token_type ?? "").toLowerCase() !== "bearer" ||
        typeof body.expires_in !== "number" || !Number.isFinite(body.expires_in) ||
        body.expires_in <= 0) {
      throw new KameAuthError("KAME_AUTH_INVALID_RESPONSE");
    }
    const lifetime = body.expires_in * 1000;
    cached = { token: body.access_token, expiresAt: now() + lifetime - Math.min(60000, lifetime * 0.1) };
    return cached.token;
  }

  async function getToken() {
    if (cached && now() < cached.expiresAt) return cached.token;
    if (!pending) pending = requestToken().finally(() => { pending = undefined; });
    return pending;
  }

  return { getToken, invalidate: () => { cached = undefined; } };
}
