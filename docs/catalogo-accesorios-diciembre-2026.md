# Ampliación comercial del catálogo — diciembre 2026

- 644 códigos únicos de accesorios y productos complementarios extraídos de los listados técnicos de diciembre 2026, sin publicar costos, precios del proveedor ni archivos originales.
- Los 68 registros anteriores permanecen intactos. No se agregaron radios, se preservaron IDs y orden; nuevos registros con SKU informado, familia, descripción y compatibilidad de referencia.
- Cada accesorio tiene `solo_cotizacion: true`: el proveedor demo devuelve stock 0, precio nulo y habilitado false. No implica existencias ni disponibilidad de venta. No se modifica Supabase ni se habilitan pagos.
- 20 referencias se marcaron para revisión técnica por discrepancias, términos contradictorios o datos incompletos; sus características dudosas no se presentan como confirmadas. La referencia genérica T del listado de montajes quedó fuera por no ser un identificador inequívoco.
- Las compatibilidades son por familia según las marcas X de los listados y no garantizan todas las variantes, bandas ni certificaciones. No se trata de una validación independiente del fabricante.
- Las 18 familias utilizan ilustraciones de identificación SVG transparentes con el texto FOTO PENDIENTE, no fotografías del modelo. Sustituir únicamente por fotografías exactas y autorizadas del código correspondiente, conservando fondo transparente; al completar, actualizar imagen e imagen_pendiente. No usar fotos de SKU similares.
- El filtro por familia aparece al seleccionar Accesorios y Repuestos; la búsqueda admite SKU y familias de radios. 24 productos por página para evitar mostrar centenares de tarjetas juntas.
- Software y licencias no se importaron todavía: la hoja contiene referencias restringidas y requiere una revisión comercial separada.
- Pruebas de regresión incluidas para duplicados, rutas de imágenes y bloqueo de la compra demo. Ejecutar `node --test tests/*.test.mjs` y `npm run build` en el entorno de desarrollo antes de publicar a producción.
