// Fuente única de datos comerciales ficticios. No representa existencias ni precios reales.
// Importar únicamente desde flujos protegidos por import.meta.env.DEV.
export function createDemoCommercialCatalog(productos) {
  return new Map(productos.map((producto, i) => [producto.id, producto.solo_cotizacion === true ? {
    moneda: "CLP", precioNeto: null, ivaBps: 1900, stockDisponible: 0,
    habilitado: false, sku: producto.sku || null, plazoEntrega: "Plazo por confirmar"
  } : {
    moneda: "CLP",
    precioNeto: 100000 + i * 10000,
    ivaBps: 1900,
    stockDisponible: 5 + i % 10,
    habilitado: true,
    // Un marcador visual no es un SKU real y nunca debe enviarse al ERP.
    sku: null,
    plazoEntrega: "Entrega inmediata"
  }]));
}
