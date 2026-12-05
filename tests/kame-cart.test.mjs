import test from "node:test";
import assert from "node:assert/strict";
import { validateCart, priceCart } from "../src/lib/kame/cart-pricing.mjs";
const catalog = [{ id: "a" }, { id: "b" }];
const product = { moneda: "CLP", precioNeto: 100000, ivaBps: 1900, stockDisponible: 4, habilitado: true };
test("server ignores supplied price and calculates CLP totals", async () => {
  const items = validateCart({items:[{id:"a",cantidad:2,precioNeto:1}]}, catalog);
  const result = await priceCart(items, () => product, "demo");
  assert.deepEqual(result.totales, {neto:200000,iva:38000,total:238000});
  assert.equal(result.validado,true);
  assert.equal(result.compraHabilitada,false);
});
test("unknown IDs, duplicate IDs and invalid quantities rejected", () => {
  for (const items of [[{id:"x",cantidad:1}],[{id:"a",cantidad:1},{id:"a",cantidad:1}],[{id:"a",cantidad:0}],[{id:"a",cantidad:1.5}],[{id:"a",cantidad:1000}],[]]) {
    assert.throws(()=>validateCart({items},catalog), /INVALID_CART/);
  }
});
test("insufficient stock blocks totals", async () => {
  const result = await priceCart([{id:"a",cantidad:5}],()=>product,"demo");
  assert.equal(result.validado,false);
  assert.equal(result.lineas[0].estado,"stock_insuficiente");
  assert.equal(result.totales,null);
});
test("missing and malformed commercial data fail closed", async () => {
  for(const p of [null,{...product,precioNeto:-1},{...product,moneda:"USD"},{...product,ivaBps:undefined},{...product,habilitado:false}]) {
    const result = await priceCart([{id:"a",cantidad:1}],()=>p,"demo");
    assert.equal(result.validado,false);
    assert.equal(result.totales,null);
  }
});
