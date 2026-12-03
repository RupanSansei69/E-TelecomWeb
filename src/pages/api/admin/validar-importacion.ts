
import type { APIRoute } from "astro";
import { createSupabaseServerClient } from "../../../lib/supabase-server";
import { leerExcelEquipos } from "../../../lib/importacion-equipos";

export const prerender = false;

export const POST: APIRoute = async (context) => {
  const responder = (datos: object, status = 200) =>
    new Response(JSON.stringify(datos), {
      status,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      },
    });

  const supabase = createSupabaseServerClient(context);

  // =====================================================
  // 1. VALIDAR SESIÓN
  // =====================================================

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return responder(
      { error: "Sesión no válida." },
      401
    );
  }

  // =====================================================
  // 2. VALIDAR ADMINISTRADOR
  // =====================================================

  const { data: perfil, error: perfilError } = await supabase
    .from("perfiles")
    .select("rol,activo")
    .eq("usuario_id", user.id)
    .single();

  if (
    perfilError ||
    perfil?.rol !== "administrador" ||
    perfil.activo !== true
  ) {
    return responder(
      { error: "Acceso no autorizado." },
      403
    );
  }

  try {
    // =====================================================
    // 3. RECIBIR Y VALIDAR ARCHIVO EXCEL
    // =====================================================

    const form = await context.request.formData();
    const archivo = form.get("archivo");

    if (!(archivo instanceof File)) {
      return responder(
        { error: "Selecciona un archivo Excel." },
        400
      );
    }

    if (
      !archivo.name.toLowerCase().endsWith(".xlsx") ||
      archivo.size === 0 ||
      archivo.size > 2 * 1024 * 1024
    ) {
      return responder(
        {
          error:
            "El archivo debe ser .xlsx y no superar 2 MB.",
        },
        400
      );
    }

    // =====================================================
    // 4. LEER CONTENIDO DEL EXCEL
    // =====================================================

    const resultado = await leerExcelEquipos(
      await archivo.arrayBuffer()
    );

    const errores: string[] = [...resultado.errores];

    // Si el archivo tiene errores estructurales,
    // no continuar con las consultas a Supabase.
    if (errores.length > 0) {
      return responder({
        equipos: resultado.equipos,
        errores,
        total: resultado.equipos.length,
        valido: false,
      });
    }

    // =====================================================
    // 5. CONSULTAR PRODUCTOS Y BODEGAS
    // =====================================================

    const [productosRes, bodegasRes] = await Promise.all([
      supabase
        .from("productos")
        .select("id,nombre,control_inventario"),

      supabase
        .from("bodegas")
        .select(
          "id,codigo,nombre,ciudad,activa,empresa_id"
        ),
    ]);

    if (productosRes.error || bodegasRes.error) {
      console.error(
        "Error consultando productos o bodegas:",
        productosRes.error,
        bodegasRes.error
      );

      return responder(
        {
          error:
            "No fue posible consultar productos o bodegas.",
        },
        500
      );
    }

    const productos = productosRes.data ?? [];
    const bodegas = bodegasRes.data ?? [];

    // =====================================================
    // 6. PREPARAR MAPAS DE CONSULTA
    // =====================================================

    const productosMap = new Map(
      productos.map((producto) => [
        producto.id,
        producto,
      ])
    );

    // Utilizamos códigos únicos de bodega:
    //
    // CAL    = E-TELECOM Calama
    // STG    = E-TELECOM Santiago
    // ER-CAL = E-RENTALS Calama
    // ER-STG = E-RENTALS Santiago

    const bodegasMap = new Map(
      bodegas
        .filter((bodega) => bodega.activa === true)
        .map((bodega) => [
          bodega.codigo.trim().toUpperCase(),
          bodega,
        ])
    );

    // =====================================================
    // 7. VALIDAR CADA EQUIPO DEL EXCEL
    // =====================================================

    const equipos = resultado.equipos.map((equipo) => {
      const producto = productosMap.get(
        equipo.producto_id
      );

      // Validar producto
      if (
        !producto ||
        producto.control_inventario !== "serie"
      ) {
        errores.push(
          `Fila ${equipo.fila}: producto inexistente o sin control por serie (${equipo.producto_id}).`
        );
      }

      // Normalizar código de bodega
      const codigoBodega = equipo.bodega
        .trim()
        .toUpperCase();

      // Buscar exclusivamente por código único
      const bodega = bodegasMap.get(codigoBodega);

      if (!bodega) {
        errores.push(
          `Fila ${equipo.fila}: código de bodega inexistente o inactivo (${equipo.bodega}). Códigos válidos: CAL, STG, ER-CAL, ER-STG.`
        );
      }

      return {
        ...equipo,

        // Código de bodega normalizado
        bodega: codigoBodega,

        // Información del producto
        producto_nombre:
          producto?.nombre ?? "Producto no encontrado",

        // ID real de la bodega en Supabase
        bodega_id: bodega?.id ?? null,
      };
    });

    // =====================================================
    // 8. PREPARAR SERIES Y CÓDIGOS INTERNOS
    // =====================================================

    const seriesExcel = new Set(
      equipos
        .map((equipo) =>
          equipo.numero_serie.trim().toUpperCase()
        )
        .filter(Boolean)
    );

    const codigosExcel = new Set(
      equipos
        .map((equipo) =>
          equipo.codigo_interno.trim().toUpperCase()
        )
        .filter(Boolean)
    );

    // =====================================================
    // 9. DETECTAR DUPLICADOS EN SUPABASE
    // =====================================================

    if (
      seriesExcel.size > 0 ||
      codigosExcel.size > 0
    ) {
      // Consulta paginada para evitar el límite
      // habitual de 1.000 registros por respuesta.

      for (let desde = 0; ; desde += 1000) {
        const { data, error } = await supabase
          .from("equipos_serializados")
          .select(
            "id,numero_serie,codigo_interno"
          )
          .order("id", { ascending: true })
          .range(desde, desde + 999);

        if (error) {
          console.error(
            "Error consultando equipos existentes:",
            error
          );

          return responder(
            {
              error:
                "No fue posible revisar las series existentes.",
            },
            500
          );
        }

        const registros = data ?? [];

        for (const registro of registros) {
          const serieBD = (
            registro.numero_serie ?? ""
          )
            .trim()
            .toUpperCase();

          const codigoBD = (
            registro.codigo_interno ?? ""
          )
            .trim()
            .toUpperCase();

          // Número de serie ya registrado
          if (
            serieBD &&
            seriesExcel.has(serieBD)
          ) {
            errores.push(
              `La serie ${serieBD} ya está registrada en Supabase.`
            );
          }

          // Código interno ya registrado
          if (
            codigoBD &&
            codigosExcel.has(codigoBD)
          ) {
            errores.push(
              `El código interno ${codigoBD} ya está registrado en Supabase.`
            );
          }
        }

        if (registros.length < 1000) {
          break;
        }
      }
    }

    // =====================================================
    // 10. RESPUESTA DE VALIDACIÓN
    // =====================================================

    return responder({
      equipos,
      errores,
      total: equipos.length,
      valido: errores.length === 0,
    });
  } catch (error) {
    console.error(
      "Error validando importación:",
      error
    );

    return responder(
      {
        error:
          "No fue posible procesar el archivo Excel. Comprueba su formato.",
      },
      400
    );
  }
};
