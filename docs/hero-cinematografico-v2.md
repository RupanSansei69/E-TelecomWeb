# Hero cinematográfico V2

- Fuente: Connected Industries V2 de Buzzy, 4 tomas independientes.
- Original: 21.733.464 bytes; 20,718 s; video H.264 1344 × 768, 24 fps.
- Versiones sin audio: WebM VP9 2.656.926 bytes y MP4 H.264 3.294.770 bytes; 1280 × 732, ~20,71 s; MP4 faststart.
- Póster WebP: 81.504 bytes, incluido en Git.
- Cortes detectados por análisis de escenas FFmpeg: 5,166667 / 10,333333 / 15,541667 s. El indicador usa el tiempo del video, no un temporizador.
- Reproducción 0,65x (aprox. 31,9 s por vuelta), sin alterar los archivos.
- En escritorio: autoplay silenciado mediante JS, bucle y pausa al salir de pantalla o al ocultar pestaña. En móviles, ahorro de datos y movimiento reducido: póster por defecto, con control explícito de reproducción.
- Los dos videos optimizados están publicados en Buzzy. El script `scripts/sync-hero-media.mjs` los descarga automáticamente en `public/videos` al ejecutar `npm run dev` o `npm run build`, verifica SHA-256 y reutiliza las copias locales. Las copias están ignoradas en Git; el póster sí está versionado. Si falla la descarga, se conserva la página con respaldo remoto y póster local.
- Si el servidor de desarrollo ya estaba activo durante el pull, reinícialo con `npm run dev` para sincronizar la caché. El componente puede utilizar los enlaces optimizados mientras falten copias locales.
- No se modifican las demás secciones ni el encabezado compartido.
