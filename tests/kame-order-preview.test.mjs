import test from "node:test";
import assert from "node:assert/strict";
import { priceCart } from "../src/lib/kame/cart-pricing.mjs";
import { createDemoOrderPreview } from "../src/lib/kame/order-preview.mjs";
const catalog=[{id:"a",nombre:"Radio de prueba"}];
const lookup=()=>({moneda:"CLP",precioNeto:110000,ivaBps:1900,stockDisponible:6,habilitado:true});
const options={tipo:"persona",documento:"boleta",entrega:"retiro",sucursal:"calama"};
test("preview uses server totals and has no real folio or buyer data",async()=>{
 const pricing=await priceCart([{id:"a",cantidad:3}],lookup,"demo");
 const result=createDemoOrderPreview(pricing,catalog,{...options,Rut:"ignored",total:1},()=>"test");
 assert.equal(result.referencia,"DEMO-test");
 assert.equal(result.enviadoERP,false);
 assert.equal(result.persistido,false);
 assert.equal(result.datosPedido.total,392700);
 assert.equal(result.datosPedido.ValorImpto1,62700);
 assert.equal(result.datosPedido.Afecto,330000);
 assert.equal(result.datosPedido.Detalle[0].PrecioUnitario,110000);
 assert.equal("Folio" in result.datosPedido,false);
 assert.equal("Rut" in result.datosPedido,false);
});
test("invalid company document and shipping branch rejected",async()=>{
 const pricing=await priceCart([{id:"a",cantidad:1}],lookup,"demo");
 for(const o of [{...options,tipo:"empresa"},{...options,entrega:"despacho"},{...options,sucursal:"unknown"}])
  assert.throws(()=>createDemoOrderPreview(pricing,catalog,o),/INVALID_ORDER_OPTIONS/);
});
test("insufficient stock and real data cannot produce demo draft",async()=>{
 for(const [qty,source] of [[7,"demo"],[1,"erp"]]){
 const pricing=await priceCart([{id:"a",cantidad:qty}],lookup,source);
 assert.throws(()=>createDemoOrderPreview(pricing,catalog,options),/ORDER_NOT_VALIDATED/);
 }
});
test("invoice and delivery without assigned warehouse",async()=>{
 const pricing=await priceCart([{id:"a",cantidad:1}],lookup,"demo");
 const result=createDemoOrderPreview(pricing,catalog,{tipo:"empresa",documento:"factura",entrega:"despacho",sucursal:null});
 assert.equal(result.datosPedido.Documento,"Factura Electrónica");
 assert.equal(result.sucursalReferencia,null);
 assert.equal("Bodega" in result.datosPedido,false);
});
