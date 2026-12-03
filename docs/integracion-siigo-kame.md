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

## Fase 2B: consultas reales documentadas (solo lectura)
Se añadieron las rutas confirmadas por el usuario en Postman:
- GET Maestro/getListArticulo?Sku={SKU}
- GET Inventario/getStockArticuloByBodega/{Nombre_Articulo}/{Nombre_Bodega}
- GET Inventario/getStock
- GET Inventario/getStockBodega/{Nombre_Bodega}
- GET Maestro/getListFicha?rut={Rut}

Con credenciales API válidas en .env, ejecutar:
`node --env-file=.env scripts/kame-probe.mjs "SKU_REAL" "NOMBRE_EXACTO_BODEGA"`

La prueba consulta un artículo y una bodega; muestra tipos y nombres de campos, no valores.
Revisar la salida antes de compartirla y ocultar cualquier identificador sensible.
Una respuesta HTTP exitosa no garantiza que el ERP devuelva registros válidos.
Las respuestas de ejemplo no están disponibles en la documentación recibida: falta
confirmar el esquema, la semántica de stock vendible y la lista de precios autorizada.
No se conecta aún el proveedor GET al carrito público. No se expone el maestro de clientes.
No se implementa caché de datos comerciales ni límites globales para tráfico público hasta
confirmar el contrato de respuesta y el presupuesto de peticiones.

## Pedidos y KamePay
POST Documento/addPedido: el ejemplo recibido incluye Usuario, Documento, Sucursal,
Rut, TipoDocumento=PEDIDO, Folio, RznSocial, Giro, Direccion, Ciudad, Comuna, Telefono,
Email, Fecha, Comentario, FormaPago, Afecto, Exento, Descuento, TipoImpto1,
ValorImpto1, total, FechaVencimiento, Bodega, EsInventariable, Vendedor, Recargo,
PorcDescuento, PorcRecargo, Contacto, Observacion, Comision, FichaDireccion, Detalle,
Cuotas y Referencias. No todos están confirmados como obligatorios.
FormaPago 1 contado; 2 crédito requiere cuotas. El ejemplo incluye un folio explícito:
confirmar asignación de folios, tratamiento de duplicados, reserva de stock, creación
de fichas y respuesta de éxito antes de enviar pedidos. No reutilizar valores del ejemplo.
GET Documento/getLinkKamePay/{documento}/{folio}: la documentación limita el tipo
a Factura Electrónica, Nota de Débito Electrónica y Boleta Electrónica. No incluye
PEDIDO. Se requiere servicio KPAY y verificar cómo se confirma el pago, y qué ocurre
si el cliente abandona o falla el pago. No emitir DTE antes de definir el flujo con finanzas.
No se añaden operaciones de escritura ni de cobro en esta fase.

### Diagnóstico inicial sin bodega
Si el usuario del portal no puede consultar bodegas, se puede omitir ese argumento:
`node --env-file=.env scripts/kame-probe.mjs "SKU_REAL"`
Si no se conoce el SKU, la documentación de getListArticulo permite filtrar por descripción (parametro descrito como descripcion; comprobar con una consulta real):
`node --env-file=.env scripts/kame-probe.mjs --descripcion "DESCRIPCION_REAL"`
No asumir que el número de parte incluido en el nombre es el SKU del ERP. El script sigue mostrando solo la forma de la respuesta. No cargar artículos piloto ni precios internos al catálogo público hasta confirmar identificación y autorización comercial.

## Fase 3: checkout local simulado
- El carrito valida al abrirse y 450 ms después de un cambio, solo mientras está abierto. Se conserva el botón manual.
- El checkout solo se habilita tras validar todos los productos en modo demo. Se muestra como diálogo en el catálogo y conserva la selección al cerrarlo.
- Datos ficticios de comprador (persona o empresa), boleta/factura, datos tributarios y retiro/despacho. Para empresas se preselecciona factura; decisión de interfaz pendiente de confirmación comercial. Calama/Santiago son opciones de referencia, no bodegas ERP verificadas.
- El formulario valida RUT y campos requeridos localmente; no transmite ni almacena información del comprador. La validación final consulta únicamente IDs de productos y cantidades al endpoint de simulación. No genera pedidos, cobros ni DTE. No calcula despacho.
- Prueba: KAME_DEMO_MODE=true, npm run dev, agregar MXM600 (stock simulado disponible), abrir carrito, esperar validación, continuar al checkout con datos ficticios. Revisar los tipos de comprador/entrega, RUT inválido, confirmación simulada y cerrar. Verificar modo demo desactivado y stock insuficiente bloquean checkout. Ejecutar npm run build antes de merge.

## Fase 4A: borrador de pedido simulado
El endpoint de validación demo admite un objeto opcional preview con tipo, documento, entrega y sucursal de referencia. No se envían RUT, nombres, correo, teléfono ni dirección. El servidor recalcula el carrito y genera un borrador temporal con referencia DEMO, detalle, neto e IVA. Se modelan algunos campos documentados de addPedido, pero no se asignan valores ERP no confirmados ni se llama a addPedido. No existe persistencia ni reserva; cada validación puede generar otra referencia de prueba. Solo funciona en desarrollo con KAME_DEMO_MODE=true. La simulación usa todos los productos afectos al 19%. Pendiente: SKU, ficha, folios, configuración de bodega, impuestos reales, persistencia/idempotencia y ambiente de prueba. Ejecutar node --test tests/*.test.mjs y npm run build; comprobar también visualmente el checkout.
