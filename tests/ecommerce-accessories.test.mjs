import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
const catalog=JSON.parse(readFileSync(new URL("../src/data/productos.json",import.meta.url),"utf8"));
test("catálogo ampliado sin códigos ni identificadores duplicados",()=>{
 const items=catalog.filter(p=>["accesorios","repuestos","licencias"].includes(p.categoria));
 assert.equal(new Set(catalog.map(p=>p.id)).size,catalog.length);
 assert.equal(items.length,720);
 assert.equal(items.filter(p=>p.categoria==="accesorios").length,619);
 assert.equal(items.filter(p=>p.categoria==="repuestos").length,25);
 assert.equal(items.filter(p=>p.categoria==="licencias").length,76);
 assert.equal(new Set(items.map(p=>p.sku)).size,items.length);
 assert.equal(catalog.filter(p=>["portatiles","moviles","satelitales","repetidores"].includes(p.categoria)).length,68);
 for(const item of items){
   assert.match(item.sku,/^[A-Z0-9][A-Z0-9._-]{1,29}$/);
   assert.equal(item.solo_cotizacion,true);
   assert.ok(item.subcategoria);
   assert.ok(Array.isArray(item.compatibilidad));
   assert.equal(item.faenas.length,0);
   assert.ok(existsSync(new URL("../public"+item.imagen,import.meta.url)),item.imagen);
   assert.ok(!Object.keys(item).some(k=>/precio|costo|stock/.test(k)));
   if(item.revision_tecnica) assert.equal(item.frecuencia,"");
 }
});
test("referencias R7 y R5 provienen de las familias del listado",()=>{
 const r7=catalog.find(p=>p.sku==="PMNN4807");
 const r5=catalog.find(p=>p.sku==="PMNN4888");
 assert.deepEqual(r7.compatibilidad,["R7"]);
 assert.deepEqual(r5.compatibilidad,["R5"]);
 assert.ok(catalog.find(p=>p.sku==="PMAD4147").revision_tecnica);
});

test("licencias conservan activaciones y restricciones sin stock ficticio",()=>{
 const items=catalog.filter(p=>p.categoria==="licencias");
 assert.equal(items.filter(p=>p.portafolio_restringido).length,14);
 for(const item of items){assert.ok(Array.isArray(item.licencia_incluida_en));assert.ok(item.licencia_incluida_en.every(m=>!item.compatibilidad.includes(m)));assert.equal(item.solo_cotizacion,true);}
});
test("imágenes enlazadas conservan respaldo local y origen oficial",()=>{
 const items=catalog.filter(p=>p.imagen_oficial);
 assert.equal(items.length,5);
 for(const item of items){assert.equal(new URL(item.imagen_oficial).hostname,"www.motorolasolutions.com");assert.equal(new URL(item.fuente_imagen).hostname,"www.motorolasolutions.com");assert.ok(item.imagen_oficial.endsWith(".png"));assert.ok(existsSync(new URL("../public"+item.imagen,import.meta.url)));}
});
