# E-TELECOM: comercio electrónico independiente

## Alcance acordado
Una única bodega física dedicada a ventas web. El catálogo técnico existente
(src/data/productos.json) permanece visible; los datos comerciales serán independientes.
Siigo Kame queda respaldado en su rama anterior; no se sincronizará automáticamente.
El ERP administrativo seguirá requiriendo conciliación, facturación y registro interno.
No reutilizar existencias de las dos bodegas del módulo histórico ni importar series sin revisar.

## Fase 1 — propuesta de migración inicial
supabase/migrations/202612050001_web_productos.sql contiene los 68 identificadores
del catálogo actual. Precio y SKU sin confirmar, stock inicial cero, venta y promoción
deshabilitadas. No ejecutar en producción sin respaldo y revisión.
La tabla no tiene acceso para anon ni authenticated. Los futuros endpoints públicos
mostrarán solo los campos comerciales permitidos; las funciones de modificación
validarán el perfil autorizado. No introducir service_role en el cliente.
No es necesario modificar o eliminar las tablas antiguas.
La migración no se ha aplicado todavía. La interfaz heredada sigue en simulación.

## Reglas comerciales propuestas
Producto visible aunque no tenga stock; cuando no tenga unidades disponibles,
leyenda A pedido y cotización habilitada, compra deshabilitada. Si no hay precio
confirmado, mostrar consultar precio. Si el stock no puede consultarse, mostrar
disponibilidad no confirmada, sin permitir compras. No mostrar datos ficticios como reales.
Descuentos por volumen: 10 a 19 hasta 10%, 20 a 29 hasta 15%, 30 o más hasta 20%.
Por SKU habilitado, no por suma arbitraria de productos distintos. Solo una invitación
a solicitar cupón a ventas; el vendedor aprueba el porcentaje y margen.
No es descuento automático. El cupón deberá tener vigencia, cantidad mínima,
SKU, límite de uso y autorización, validación en servidor y no acumulación.
Confirmar con gerencia los tramos y precios antes de activarlos; los escalones
pueden generar una caída del total al cruzar un umbral.

## Siguiente orden
1. Validar la migración en un proyecto de pruebas y definir acceso administrativo.
2. Implementar panel de precios/stock y catálogo público con estados.
3. Crear reservas y pedidos de manera transaccional e idempotente; auditoría,
   vencimiento de reservas y conciliación con la bodega física.
4. Cupones: emisión y consumo transaccionales; vincular al cliente si se verifica
   su identidad. No guardar códigos secretos en el repositorio.
5. Elegir pasarela, verificar pagos en servidor y resolver pagos tardíos/reembolsos.
6. Definir facturación y conciliación administrativa con Kame.
7. Pruebas de concurrencia, seguridad, montos, despacho y despliegue.

No se habilitan compras reales en esta fase. El diseño del encabezado no se toca
hasta aprobación visual del usuario.
