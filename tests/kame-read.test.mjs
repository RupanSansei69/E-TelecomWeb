import test from "node:test";
import assert from "node:assert/strict";
import { createKameReadClient } from "../src/lib/kame/read-client.mjs";
function fixture(fetchImpl) {
  let refresh = 0;
  return { client: createKameReadClient({ fetchImpl, auth: {
    getToken: async () => "fake-token-" + refresh, invalidate: () => { refresh++; }
  } }), refresh: () => refresh };
}
test("GET requests match documentation and encode parameters", async () => {
  const urls = [];
  const {client} = fixture(async (url, init) => {
    urls.push(url);
    assert.equal(init.method, "GET");
    assert.equal(init.headers.Authorization, "Bearer fake-token-0");
    assert.equal(init.redirect, "error");
    return Response.json({ mock: true });
  });
  assert.deepEqual(await client.getArticulo("R7 + UHF"), {mock:true});
  await client.getStockArticuloByBodega("R7 UHF", "Bodega Calama");
  await client.getStock();
  await client.getStockBodega("Bodega Santiago");
  await client.getFicha("11111111-1");
  assert.deepEqual(urls, [
    "https://api.kameone.cl/api/Maestro/getListArticulo?Sku=R7+%2B+UHF",
    "https://api.kameone.cl/api/Inventario/getStockArticuloByBodega/R7%20UHF/Bodega%20Calama",
    "https://api.kameone.cl/api/Inventario/getStock",
    "https://api.kameone.cl/api/Inventario/getStockBodega/Bodega%20Santiago",
    "https://api.kameone.cl/api/Maestro/getListFicha?rut=11111111-1"
  ]);
});
test("401 renews once, 429 does not retry", async () => {
  let calls = 0;
  const {client,refresh} = fixture(async () => ++calls === 1 ? new Response("",{status:401}) : new Response("private",{status:429}));
  await assert.rejects(client.getStock(),{code:"KAME_READ_HTTP_ERROR",status:429});
  assert.equal(calls,2); assert.equal(refresh(),1);
});
test("invalid inputs cannot change the endpoint or request all articles", async () => {
  const {client} = fixture(() => assert.fail("network not expected"));
  assert.throws(()=>client.getArticulo(" "),{code:"KAME_INVALID_PARAMETER"});
  assert.throws(()=>client.getStockArticuloByBodega("..","bodega"),{code:"KAME_INVALID_PARAMETER"});
  assert.throws(()=>client.getStockBodega("../path"),{code:"KAME_INVALID_PARAMETER"});
});
test("invalid JSON and network errors are sanitized", async () => {
  const a = fixture(async()=>new Response("not json"));
  await assert.rejects(a.client.getStock(),{code:"KAME_READ_INVALID_JSON"});
  const b = fixture(async()=>{throw Error("secret");});
  await assert.rejects(b.client.getStock(),{code:"KAME_READ_UNREACHABLE"});
});

test("description filter is encoded; empty description is rejected", async () => {
  let calls = 0;
  const {client} = fixture(async (url, init) => {
    calls++;
    assert.equal(url, "https://api.kameone.cl/api/Maestro/getListArticulo?descripcion=Cable+%26+parlante");
    assert.equal(init.method, "GET");
    return Response.json([]);
  });
  assert.deepEqual(await client.getArticuloByDescripcion("Cable & parlante"), []);
  assert.throws(() => client.getArticuloByDescripcion(" "), {code:"KAME_INVALID_PARAMETER"});
  assert.equal(calls, 1);
});
