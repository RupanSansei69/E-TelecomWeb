import { CART_KEY, readCheckoutCart, readCouponSession, clearCouponSession, validRut, pricingFingerprint } from "./checkout-state.mjs";

const $ = id => document.getElementById(id);
const text = (id, value) => { $(id).textContent = value; };
const value = id => $(id).value.trim();
const selected = name => document.querySelector('input[name="' + name + '"]:checked')?.value;
const money = new Intl.NumberFormat("es-CL", { style:"currency", currency:"CLP", maximumFractionDigits:0 });
const fmt = n => typeof n === "number" ? money.format(n) : "—";
const root = $("checkout-root");
const form = $("checkout-form");
const catalog = JSON.parse($("checkout-catalog").textContent);
const products = new Map(catalog.map(p => [p.id,p]));
let items = [];
try { items = readCheckoutCart(window.localStorage, catalog); } catch {}
let coupon = items.length ? readCouponSession() : null;
let pricing = null, busy = false, complete = false, stale = false, step = 0;
const demo = root.dataset.demo === "true";
const formStatus = (msg = "", error = false) => {
  text("form-status",msg); $("form-status").hidden = !msg; $("form-status").classList.toggle("error",error);
};
const commercialStatus = (msg = "", error = false) => {
  text("commercial-status",msg); $("commercial-status").hidden = !msg; $("commercial-status").classList.toggle("error",error);
};
const freeShipping = () => pricing?.despacho ? pricing.despacho.estado === "gratis" && pricing.despacho.costo === 0 : root.dataset.freeShipping === "true";
const freeDelivery = () => selected("delivery") === "retiro" || freeShipping();
const commercialOK = () => Boolean(pricingFingerprint(pricing) && (!coupon || pricing?.cupon?.estado === "aplicado"));
const buyerCompany = () => selected("buyer") === "empresa";
const setGroup = (id, enabled) => {
  const el = $(id); el.hidden = !enabled;
  for (const field of el.querySelectorAll("input,select")) { field.disabled = !enabled; field.required = enabled; }
};
function updateBuyer() {
  const company = buyerCompany();
  text("document-type",company ? "Factura electrónica" : "Boleta electrónica");
  text("name-label",company ? "Razón social *" : "Nombre completo *");
  $("buyer-name").placeholder = company ? "Nombre de la empresa" : "Nombre y apellido";
  setGroup("giro-wrap",company);
  setGroup("billing",company);
  $("email-hint").hidden = !coupon;
  $("buyer-email").setCustomValidity("");
  $("copy-address").hidden = !company;
}
function updateDelivery() {
  const shipping = selected("delivery") === "despacho";
  setGroup("shipping-fields",shipping);
  setGroup("pickup-fields",!shipping);
  $("copy-address").hidden = !buyerCompany();
  text("delivery-price",freeShipping() ? "Sin costo" : "Tarifa por confirmar");
  text("shipping-note",freeShipping() ? "Cobertura de despacho sujeta a confirmación." : "La tarifa aún no está definida. Selecciona retiro en sucursal para continuar esta prueba.");
}
function controls() {
  $("to-delivery").disabled = busy || stale || !commercialOK();
  $("to-review").disabled = busy || stale || !commercialOK() || !freeDelivery();
  $("confirm").disabled = busy || stale || complete || !commercialOK() || !freeDelivery() || step !== 2;
  $("remove-coupon").disabled = busy || stale || complete;
  $("retry").disabled = busy || stale || complete;
  // No saltar etapas sin validar; solo retroceder.
  for (const btn of document.querySelectorAll("[data-go]")) {
    const n = Number(btn.dataset.go);
    btn.disabled = busy || stale || complete || n >= step;
    btn.classList.toggle("is-done",n < step);
    btn.querySelector(".step-number").textContent = n < step ? "✓" : String(n+1);
    if (n === step) btn.setAttribute("aria-current","step"); else btn.removeAttribute("aria-current");
  }
  for (const btn of document.querySelectorAll("[data-back]")) btn.disabled = busy || stale || complete;
  form.inert = busy || stale || complete;
}
function renderSummary() {
  text("item-count",items.length + (items.length === 1 ? " producto" : " productos") + " · " + items.reduce((s,i)=>s+i.cantidad,0) + " unidades");
  const list = $("summary-products");
  list.replaceChildren();
  for (const item of items) {
    const product = products.get(item.id);
    const line = pricing?.lineas?.find(l=>l.id === item.id);
    const row = document.createElement("article"); row.className = "summary-line";
    const image = document.createElement("img"); image.className = "summary-thumb"; image.src = product.imagen; image.alt = ""; image.loading = "lazy";
    const info = document.createElement("div"), name = document.createElement("strong"); name.textContent = product.nombre; info.append(name);
    const add = (msg,cls = "") => { const el = document.createElement("small"); el.textContent = msg; el.className = cls; info.append(el); };
    add(item.cantidad + " × " + fmt(line?.precioNeto) + " neto");
    if (line?.estado === "disponible") add("Disponible · " + line.stockDisponible + " u.","stock-ok");
    else if (line?.estado === "stock_insuficiente") add("Stock insuficiente · " + line.stockDisponible + " u.","stock-error");
    else add("Disponibilidad por confirmar",line ? "stock-error" : "");
    if (typeof line?.subtotal === "number") add("Subtotal neto: " + fmt(line.subtotal));
    if (line?.descuento) add("Descuento: " + fmt(line.descuento),"stock-ok");
    row.append(image,info); list.append(row);
  }
  $("coupon-summary").hidden = !coupon;
  $("coupon-summary").classList.toggle("rejected",pricing?.cupon?.estado === "rechazado");
  text("coupon-state",pricing?.cupon?.estado === "aplicado" ? "Cupón aplicado" : pricing?.cupon?.estado === "rechazado" ? "Revisa tu cupón" : "Cupón pendiente");
  text("coupon-message",pricing?.cupon?.mensaje ?? "");
  const t = pricing?.totales;
  const discount = t?.descuento ?? 0;
  $("discount-row").hidden = !discount; $("net-row").hidden = !discount;
  text("subtotal",fmt(t?.subtotalNeto ?? t?.neto));
  text("discount",discount ? "−" + fmt(discount) : "—");
  text("net",fmt(t?.neto)); text("tax",fmt(t?.iva));
  const shipping = selected("delivery") === "despacho", free = freeDelivery();
  text("shipping-label",shipping ? "Despacho" : "Retiro");
  text("shipping-cost",free ? "Sin costo" : "Por confirmar");
  $("shipping-cost").classList.toggle("free",free);
  text("total-label",free ? "Total a pagar" : "Total productos");
  text("total",commercialOK() && free ? fmt(t?.total) : "—");
  $("free-benefit").hidden = !shipping || !free;
  updateDelivery(); controls();
}
function showStep(n) {
  step = n;
  for (const panel of document.querySelectorAll("[data-step]")) panel.hidden = Number(panel.dataset.step) !== n;
  if (n === 2) renderReview();
  controls();
  document.querySelector('[data-step="' + n + '"] h2')?.focus({preventScroll:true});
  window.scrollTo({top:Math.max(0,document.querySelector(".steps").getBoundingClientRect().top + window.scrollY - 12),behavior:"instant"});
}
function checkFields(n) {
  const panel = document.querySelector('[data-step="' + n + '"]');
  for (const el of panel.querySelectorAll("input:not(:disabled),select:not(:disabled)")) {
    el.setCustomValidity("");
    if (el.required && el.type !== "radio" && !el.value.trim()) el.setCustomValidity("Completa este campo.");
    if (el.id === "rut" && !validRut(el.value)) el.setCustomValidity("Ingresa un RUT de prueba con dígito verificador válido.");
    if (el.id === "buyer-email" && coupon && el.value.trim().toLowerCase() !== coupon.correo) el.setCustomValidity("Utiliza el correo autorizado para el cupón.");
    if (!el.checkValidity()) { if (step !== n) showStep(n); el.reportValidity(); return false; }
  }
  if (n === 1 && !freeDelivery()) { formStatus("Selecciona retiro en sucursal; la tarifa de despacho aún no está definida.",true); return false; }
  return true;
}
function renderReview() {
  const buyer = [buyerCompany() ? "Factura electrónica" : "Boleta electrónica",value("buyer-name"),"RUT: "+value("rut"),value("buyer-email"),value("phone")];
  if (buyerCompany()) buyer.push("Giro: "+value("giro"),"Facturación: "+[value("bill-address"),value("bill-commune"),value("bill-city"),value("bill-region")].join(", "));
  text("review-buyer",buyer.join("\n"));
  const shipping = selected("delivery") === "despacho";
  const delivery = [shipping ? "Despacho a domicilio" : "Retiro en sucursal",shipping ? [value("ship-address"),value("ship-commune"),value("ship-city"),value("ship-region")].join(", ") : selected("branch") === "calama" ? "Calama" : "Santiago",freeDelivery() ? "Sin costo" : "Tarifa por confirmar"];
  if (value("notes")) delivery.push("Observaciones: "+value("notes"));
  text("review-delivery",delivery.join("\n"));
}
async function requestPricing(preview) {
  const controller = new AbortController();
  const timer = setTimeout(()=>controller.abort(),15000);
  try {
    const response = await fetch("/api/kame/validar-carrito",{
      method:"POST", headers:{"Content-Type":"application/json"}, cache:"no-store", signal:controller.signal,
      body:JSON.stringify({items,...(coupon ? {cupon:coupon}:{}),...(preview ? {preview}:{})})
    });
    if (!response.ok && response.status !== 409) throw new Error("COMMERCIAL_UNAVAILABLE");
    const data = await response.json();
    if (data.fuente !== "demo" || !Array.isArray(data.lineas) || data.compraHabilitada !== false) throw new Error("INVALID_RESPONSE");
    return {data,ok:response.ok};
  } finally { clearTimeout(timer); }
}
function explainPricing() {
  const ok = commercialOK();
  const msg = pricing?.cupon?.estado === "rechazado" ? (pricing.cupon.mensaje + " Quita el cupón o vuelve al carrito.") : !ok ? "Revisa los productos sin disponibilidad o stock suficiente." : !freeDelivery() ? "Selecciona retiro para continuar sin costo de despacho." : "";
  commercialStatus(msg,!ok);
  $("adjust-cart").hidden = ok;
  $("retry").hidden = true;
}
async function refresh() {
  if (busy || complete || stale) return;
  busy = true; pricing = null; renderSummary();
  commercialStatus("Actualizando precios y stock…"); $("retry").hidden = true;
  try {
    const result = await requestPricing();
    if (stale) return;
    pricing = result.data; explainPricing();
  } catch {
    if (!stale) { commercialStatus("No pudimos consultar los precios y el stock. Reintenta.",true); $("retry").hidden = false; $("adjust-cart").hidden = false; }
  } finally { busy = false; renderSummary(); }
}
function cartStillMatches() {
  try { return JSON.stringify(readCheckoutCart(window.localStorage,catalog)) === JSON.stringify(items); } catch { return false; }
}
function invalidateCart() {
  if (complete || stale) return;
  stale = true; pricing = null; renderSummary();
  commercialStatus("El carrito cambió en otra pestaña. Regresa al catálogo para revisar los productos.",true);
  $("adjust-cart").hidden = false; $("retry").hidden = true;
}
function init() {
  if (!demo) { $("unavailable").hidden = false; return; }
  if (!items.length) { clearCouponSession(); $("empty-checkout").hidden = false; return; }
  $("checkout-content").hidden = false;
  if (coupon) $("buyer-email").value = coupon.correo;
  if (!freeShipping()) document.querySelector('input[name="delivery"][value="retiro"]').checked = true;
  updateBuyer(); updateDelivery(); renderSummary();
  form.addEventListener("change",e=>{
    if (e.target.name === "buyer") updateBuyer();
    if (e.target.name === "delivery") { updateDelivery(); renderSummary(); if(pricing) explainPricing(); }
    formStatus();
  });
  form.addEventListener("input",e=>{ e.target.setCustomValidity?.(""); formStatus(); });
  $("copy-address").addEventListener("click",()=>{
    for (const name of ["address","city","commune","region"]) $("ship-"+name).value = value("bill-"+name);
  });
  $("to-delivery").addEventListener("click",()=>{ if (!busy && commercialOK() && checkFields(0)) { formStatus(); showStep(1); } });
  $("to-review").addEventListener("click",()=>{ if (!busy && commercialOK() && checkFields(1)) { formStatus(); showStep(2); } });
  for (const btn of document.querySelectorAll("[data-go],[data-back]")) btn.addEventListener("click",()=>{
    const n = Number(btn.dataset.go ?? btn.dataset.back); if (!busy && !complete && n < step) { formStatus(); showStep(n); }
  });
  $("retry").addEventListener("click",refresh);
  $("remove-coupon").addEventListener("click",()=>{
    if (busy || complete || stale || !coupon) return;
    if (!clearCouponSession()) { formStatus("No se pudo quitar el cupón. Revisa el almacenamiento de esta pestaña.",true); return; }
    coupon = null; updateBuyer();
    formStatus("Cupón retirado. Se recalcularán los totales; revísalos antes de confirmar.");
    void refresh();
  });
  form.addEventListener("submit",async event=>{
    event.preventDefault();
    if (busy || stale || complete || step !== 2 || !commercialOK() || !checkFields(0) || !checkFields(1)) return;
    if (!cartStillMatches()) { invalidateCart(); return; }
    const before = pricingFingerprint(pricing);
    const entrega = selected("delivery");
    const preview = {tipo:buyerCompany()?"empresa":"persona",documento:buyerCompany()?"factura":"boleta",entrega,sucursal:entrega==="retiro"?selected("branch"):null,...(coupon?{correoCupon:value("buyer-email").toLowerCase()}:{})};
    busy = true; controls(); formStatus("Revalidando precios, stock y cupón…");
    try {
      const {data,ok} = await requestPricing(preview);
      if (stale || !cartStillMatches()) { invalidateCart(); return; }
      pricing = data; renderSummary(); explainPricing();
      if (!commercialOK() || !freeDelivery() || !ok) {
        formStatus("No se pudo confirmar. Revisa el cupón, las existencias o el método de entrega.",true);
        return;
      }
      if (before !== pricingFingerprint(pricing)) {
        formStatus("Los precios, descuentos o importes cambiaron. Revisa el nuevo resumen y confirma nuevamente.",true); return;
      }
      if (data.borrador?.estado !== "BORRADOR_SIMULADO" || data.borrador.enviadoERP !== false || data.borrador.persistido !== false || typeof data.borrador.referencia !== "string") throw new Error("INVALID_PREVIEW");
      complete = true;
      text("reference",data.borrador.referencia);
      form.reset(); form.hidden = true; formStatus();
      for (const id of ["review-buyer","review-delivery"]) text(id,"");
      $("success").hidden = false; $("success").querySelector("h2").focus();
      commercialStatus("Simulación finalizada. Tu carrito se conserva para futuras pruebas.");
    } catch {
      if (!stale) { formStatus("No se pudo generar el borrador de prueba. Reintenta la confirmación.",true); }
    } finally { busy = false; controls(); }
  });
  window.addEventListener("storage",event=>{ if ((event.key===CART_KEY || event.key===null) && !cartStillMatches()) invalidateCart(); });
  window.addEventListener("pageshow",event=>{ if (event.persisted) window.location.reload(); });
  void refresh();
}
init();
