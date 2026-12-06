import test from "node:test";
import assert from "node:assert/strict";
import { evaluateVolumeCoupon } from "../src/lib/ecommerce/volume-coupon.mjs";
import { priceCart } from "../src/lib/kame/cart-pricing.mjs";
import { createDemoOrderPreview } from "../src/lib/kame/order-preview.mjs";
const now = Date.parse("2026-12-05T12:00:00Z");
const config = { code: "PRUEBA-INTERNA", email: "prueba@example.com", expiresAt: "2026-12-31T00:00:00Z", productIds: ["a"] };
const items = [{ id:"a",cantidad:10 },{ id:"b",cantidad:10 }];
const product = { moneda:"CLP",precioNeto:100000,ivaBps:1900,stockDisponible:30,habilitado:true };
test("cupón autorizado: descuento por producto antes del IVA y totales coherentes",async()=>{
 const coupon=evaluateVolumeCoupon({codigo:" prueba-interna ",correo:" PRUEBA@EXAMPLE.COM "},items,config,now);
 assert.equal(coupon.estado,"aplicado");
 const p=await priceCart(items,()=>product,"demo",coupon);
 assert.deepEqual(p.totales,{neto:1900000,iva:361000,total:2261000,subtotalNeto:2000000,descuento:100000});
 assert.equal(p.lineas[0].descuento,100000);
 assert.equal(p.lineas[1].descuento,undefined);
 assert.equal(p.compraHabilitada,false);
 const draft=createDemoOrderPreview(p,[{id:"a",nombre:"A"},{id:"b",nombre:"B"}],{tipo:"persona",documento:"boleta",entrega:"retiro",sucursal:"calama"},()=>"test");
 assert.equal(draft.datosPedido.Descuento,100000);
 assert.equal(draft.datosPedido.total,2261000);
});
test("sin configuración, vencido, código equivocado o cantidad baja no aplica descuento",async()=>{
 const request={codigo:"PRUEBA-INTERNA",correo:"prueba@example.com"};
 for(const c of [evaluateVolumeCoupon(request,items,{},now),evaluateVolumeCoupon(request,items,config,Date.parse(config.expiresAt)),evaluateVolumeCoupon({...request,codigo:"OTRO"},items,config,now),evaluateVolumeCoupon(request,[{id:"a",cantidad:9}],config,now)]){
  assert.equal(c.estado,"rechazado");
  const p=await priceCart(items,()=>product,"demo",c);
  assert.equal(p.totales.descuento,0);
  assert.equal(p.totales.total,2380000);
 }
 assert.equal(evaluateVolumeCoupon(undefined,items,config,now),null);
});

test("correo autorizado obligatorio y revalidado al finalizar checkout",()=>{
 const request={codigo:"PRUEBA-INTERNA",correo:"prueba@example.com"};
 for (const invalid of [{...request,correo:"otro@example.com"},{...request,correo:""},{...request,correo:"sin-arroba"}, "PRUEBA-INTERNA"]) {
   assert.equal(evaluateVolumeCoupon(invalid,items,config,now).estado,"rechazado");
 }
 assert.equal(evaluateVolumeCoupon(request,items,{...config,email:undefined},now).estado,"rechazado");
 assert.equal(evaluateVolumeCoupon(request,items,config,now,{correo:"otro@example.com"}).estado,"rechazado");
 assert.equal(evaluateVolumeCoupon(request,items,config,now,{}).estado,"rechazado");
 assert.equal(evaluateVolumeCoupon(request,items,config,now,{correo:"PRUEBA@example.com"}).estado,"aplicado");
});
