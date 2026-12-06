import { randomUUID } from "node:crypto";

// Borrador interno. No es un payload habilitado para enviar a Kame.
export function createDemoOrderPreview(pricing, catalog, options, makeId = randomUUID) {
  if (!options || !["persona","empresa"].includes(options.tipo) ||
      !["boleta","factura"].includes(options.documento) ||
      (options.tipo === "empresa" && options.documento !== "factura") ||
      !["retiro","despacho"].includes(options.entrega) ||
      (options.entrega === "retiro" && !["calama","santiago"].includes(options.sucursal)) ||
      (options.entrega === "despacho" && options.sucursal !== null)) {
    throw new Error("INVALID_ORDER_OPTIONS");
  }
  if (pricing?.fuente !== "demo" || !pricing.validado || !pricing.totales ||
      !pricing.lineas?.length || !pricing.lineas.every(l => l.estado === "disponible") || pricing.cupon?.estado === "rechazado") {
    throw new Error("ORDER_NOT_VALIDATED");
  }
  const products = new Map(catalog.map(p => [p.id,p]));
  const detalle = pricing.lineas.map(line => {
    const product = products.get(line.id);
    if (!product) throw new Error("INVALID_ORDER_PRODUCT");
    return { idLocal: line.id, Descripcion: product.nombre, Cantidad: line.cantidad,
      PrecioUnitario: line.precioNeto, Total: line.subtotal, IVA: line.iva, ...(line.descuento ? { Descuento: line.descuento } : {}) };
  });
  // El proveedor demo aplica IVA 19% a todos los artículos. No inferir afecto/exento del redondeo.
  const Afecto = pricing.totales.neto;
  const Exento = 0;
  return {
    referencia: "DEMO-" + makeId(), estado: "BORRADOR_SIMULADO", enviadoERP: false,
    persistido: false, tipoComprador: options.tipo, entrega: options.entrega,
    sucursalReferencia: options.entrega === "retiro" ? options.sucursal : null,
    datosPedido: {
      TipoDocumento: "PEDIDO",
      Documento: options.documento === "factura" ? "Factura Electrónica" : "Boleta Electrónica",
      Afecto, Exento, Descuento: pricing.totales.descuento ?? 0, TipoImpto1: "IVA",
      ValorImpto1: pricing.totales.iva, total: pricing.totales.total, Detalle: detalle
    },
    pendientes: ["Usuario ERP", "Ficha cliente", "Folio", "Sucursal ERP", "Bodega", "SKU confirmado", "UnidadMedida", "UnidadNegocio", "Vendedor", "FormaPago", "Costo de despacho"]
  };
}
