import test from "node:test";
import assert from "node:assert/strict";
import { CART_KEY, COUPON_KEY, readCheckoutCart, normalizeCoupon, readCouponSession, writeCouponSession, clearCouponSession, validRut, pricingFingerprint } from "../src/lib/ecommerce/checkout-state.mjs";
const storage = () => { const data = new Map(); return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}; };
test("carrito conserva solo identificador y cantidad, sin confiar en precios locales",()=>{
 const s=storage(), catalog=[{id:"a"}];
 s.setItem(CART_KEY,JSON.stringify([{id:"a",cantidad:2,precioNeto:1}]));
 assert.deepEqual(readCheckoutCart(s,catalog),[{id:"a",cantidad:2}]);
 for(const bad of [[{id:"a",cantidad:0}],[{id:"a",cantidad:1000}],[{id:"x",cantidad:1}],[{id:"a",cantidad:1},{id:"a",cantidad:1}]]){
  s.setItem(CART_KEY,JSON.stringify(bad)); assert.deepEqual(readCheckoutCart(s,catalog),[]);
 }
});
test("cupón temporal normalizado, sin datos tributarios ni direcciones",()=>{
 const s=storage();
 assert.equal(writeCouponSession({codigo:" prueba ",correo:" TEST@example.com ",rut:"no guardar"},s),true);
 assert.deepEqual(readCouponSession(s),{codigo:"PRUEBA",correo:"test@example.com"});
 assert.equal(normalizeCoupon({codigo:"X",correo:"invalido"}),null);
 assert.equal(clearCouponSession(s),true); assert.equal(s.getItem(COUPON_KEY),null);
});
test("RUT con módulo 11",()=>{
 assert.equal(validRut("12.345.678-5"),true);
 assert.equal(validRut("12.345.678-9"),false);
 assert.equal(validRut("00000000-0"),false);
 assert.equal(validRut(""),false);
});
test("cambio comercial invalida confirmación anterior incluso si total coincide",()=>{
 const p={fuente:"demo",validado:true,totales:{neto:100,iva:19,total:119},despacho:{estado:"gratis",costo:0},lineas:[{id:"a",cantidad:1,estado:"disponible",precioNeto:100,subtotal:100,iva:19}]};
 assert.ok(pricingFingerprint(p));
 assert.notEqual(pricingFingerprint({...p,lineas:[{...p.lineas[0],id:"b"}]}),pricingFingerprint(p));
 assert.notEqual(pricingFingerprint({...p,despacho:{estado:"por_confirmar",costo:null}}),pricingFingerprint(p));
 assert.equal(pricingFingerprint({...p,cupon:{estado:"rechazado"}}),null);
 assert.equal(pricingFingerprint({...p,fuente:"erp"}),null);
});
