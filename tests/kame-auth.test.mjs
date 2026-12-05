import test from "node:test";
import assert from "node:assert/strict";
import { createKameAuth } from "../src/lib/kame/auth.mjs";

const env = { KAME_CLIENT_ID: "example-id", KAME_CLIENT_SECRET: "example-secret" };
const success = () => Response.json({ access_token: "mock-token", token_type: "Bearer", expires_in: 120 });

test("uses documented auth URL and caches concurrent token requests", async () => {
  let calls = 0;
  let time = 0;
  const auth = createKameAuth({ env, now: () => time, fetchImpl: async (url, options) => {
    calls++;
    assert.equal(url, "https://api.kameone.cl/oauth/token");
    assert.equal(options.method, "POST");
    assert.equal(options.redirect, "error");
    assert.deepEqual(JSON.parse(options.body), {
      client_id: env.KAME_CLIENT_ID, client_secret: env.KAME_CLIENT_SECRET,
      audience: "https://api.kameone.cl/api", grant_type: "client_credentials",
    });
    return success();
  } });
  assert.deepEqual(await Promise.all([auth.getToken(), auth.getToken()]), ["mock-token", "mock-token"]);
  assert.equal(await auth.getToken(), "mock-token");
  assert.equal(calls, 1);
  time = 109000;
  await auth.getToken();
  assert.equal(calls, 2);
  auth.invalidate();
  await auth.getToken();
  assert.equal(calls, 3);
});

test("missing credentials fail without network requests", async () => {
  const auth = createKameAuth({ env: {}, fetchImpl: () => assert.fail("unexpected request") });
  await assert.rejects(auth.getToken(), { code: "KAME_CREDENTIALS_MISSING" });
});

test("HTTP errors never include upstream response secrets; next call can retry", async () => {
  let calls = 0;
  const auth = createKameAuth({ env, fetchImpl: async () =>
    ++calls === 1 ? new Response("sensitive-body", { status: 401 }) : success()
  });
  await assert.rejects(auth.getToken(), { code: "KAME_AUTH_HTTP_ERROR", status: 401 });
  assert.equal(await auth.getToken(), "mock-token");
});

test("malformed successful responses fail closed", async () => {
  const auth = createKameAuth({ env, fetchImpl: async () => Response.json({ access_token: "x" }) });
  await assert.rejects(auth.getToken(), { code: "KAME_AUTH_INVALID_RESPONSE" });
});

test("network failures do not expose original error details", async () => {
  const auth = createKameAuth({ env, fetchImpl: async () => { throw Error("sensitive"); } });
  await assert.rejects(auth.getToken(), { code: "KAME_AUTH_UNREACHABLE" });
});
