import test from "node:test";
import assert from "node:assert/strict";
import { getShippingPolicy, isPhysicalProduct, resolveDelivery } from "../src/lib/ecommerce/shipping-policy.mjs";
test("despacho gratis por defecto y retiro siempre sin costo", () => {
 for (const value of [undefined, "", "true"]) {
   const p = getShippingPolicy(value);
   assert.deepEqual(p, {freeShipping:true,estado:"gratis",costo:0});
   assert.deepEqual(resolveDelivery(p,"despacho"), {estado:"gratis",costo:0});
 }
 assert.deepEqual(resolveDelivery(getShippingPolicy("false"),"retiro"), {estado:"gratis",costo:0});
});
test("desactivar despacho gratuito no inventa un cobro", () => {
 for (const value of ["false","invalid"]) {
   const p = getShippingPolicy(value);
   assert.equal(p.freeShipping,false);
   assert.deepEqual(resolveDelivery(p,"despacho"),{estado:"por_confirmar",costo:null});
 }
 assert.throws(()=>resolveDelivery(getShippingPolicy(),"unknown"),/INVALID_DELIVERY_METHOD/);
});
test("licencias y servicios no reciben etiqueta de despacho físico", () => {
 for (const categoria of ["portatiles","moviles","satelitales","repetidores","accesorios","repuestos"]) assert.equal(isPhysicalProduct({categoria}),true);
 for (const categoria of ["licencias","instalaciones","servicios",undefined]) assert.equal(isPhysicalProduct({categoria}),false);
});
