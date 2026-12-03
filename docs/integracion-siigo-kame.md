# Integración E-Telecom / Siigo Kame

## Estado
Primera etapa: autenticación de servidor y auditoría de códigos SKU.
No habilita ventas, pagos, facturación ni modificaciones al ERP. El carrito existente conserva su selección y las cotizaciones se conservan intactas. No se agregan rutas públicas
de diagnóstico. No usar credenciales de E-Rentals.

## Prueba local (Node >= 22.12)
1. Agregar KAME_CLIENT_ID y KAME_CLIENT_SECRET al archivo .env de la raíz,
   conservando cualquier configuración existente. Verificar que .env se
   encuentre ignorado: git check-ignore .env
2. Ejecutar: node --env-file=.env scripts/kame-check.mjs
3. Si aparece KAME_AUTH_HTTP_ERROR, revisar el estado HTTP y consultar al proveedor.
   No compartir el token, las claves ni capturas que las incluyan.
4. Pruebas simuladas: node --test tests/kame-auth.test.mjs
5. Revisar catálogo: node scripts/kame-sku-audit.mjs
   El resultado no será exitoso mientras existan productos sin SKU.
   Editar src/data/kame-skus.json solo con códigos reales y confirmados.
   El formato es un objeto cuya clave es el id local y cuyo valor es el SKU
   real del ERP. No asignar códigos por similitud del nombre.

## Referencias y alcance
- Documentación anterior: https://documenter.getpostman.com/view/8240263/T17FCpKj
- Nueva versión enlazada por la anterior: https://mzujlb48px.apidog.io/
- Autenticación implementada según la documentación anterior: OAuth client credentials.
- Confirmar la versión de la API habilitada para E-Telecom antes de usarla en producción.

## Pendiente para compras reales
1. Obtener documentación vigente y respuestas anonimizadas de productos,
   stock disponible por bodega, listas de precios, clientes y pedidos.
2. Confirmar SKU por variante, lista de precios pública, moneda, IVA, bodegas
   autorizadas para venta web y comportamiento de reservas. No exponer costos.
3. Implementar consulta del catálogo del ERP en servidor, con caché acotada
   y límites de peticiones; cruzar únicamente los productos mapeados.
4. Validar cantidades, precio, moneda e impuestos en servidor antes de confirmar
   una compra. Si el ERP falla, bloquear checkout; jamás usar precios inventados.
5. Persistir pedidos y estados de pago con identificadores únicos, verificar
   webhooks de la pasarela y evitar duplicación de pedidos y documentos.
6. Confirmar ambiente de pruebas y flujo de facturación con finanzas antes
   de activar operaciones de escritura. Probar pagos, stock concurrente,
   fallos y conciliación. No habilitar compras en la rama principal sin estas pruebas.

El adaptador Node ya existe en el proyecto. Los futuros endpoints Astro
deben ser dinámicos (prerender = false), mantener credenciales en servidor y
retornar solo los datos comerciales públicos necesarios.

## Fase 2: validación comercial local
- Añadir KAME_DEMO_MODE=true a .env y reiniciar npm run dev.
- En /productos, abrir Mi carrito y pulsar Validar precios y stock.
- Los valores son ficticios, no provienen del ERP. La simulación se bloquea en producción, incluso con la variable activa.
- El endpoint POST /api/kame/validar-carrito acepta únicamente IDs locales y cantidades, calcula en servidor y rechaza datos inválidos. Los totales se ocultan si falta stock o precio.
- Cambiar una cantidad invalida la consulta previa. No se reservan existencias ni se registran ventas.
- Ejecutar node --test tests/kame-auth.test.mjs tests/kame-cart.test.mjs.
- El proveedor comercial real sigue pendiente: requiere documentación y ejemplos de respuesta Kame, lista de precios, moneda/IVA, stock vendible y SKU verificados. La interfaz normalizada es interna, no una suposición sobre el JSON del ERP.
- El cálculo de IVA es por línea en la simulación y requiere conciliación con las reglas reales de Kame antes de facturar.
