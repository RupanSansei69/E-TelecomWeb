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
  // 2. VALIDAR PERMISOS DE ADMINISTRADOR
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
    // 3. RECIBIR Y VALIDAR ARCHIVO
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
    // 4. LEER EXCEL ORIGINAL
    // =====================================================

    const resultado = await leerExcelEquipos(
      await archivo.arrayBuffer()
    );

    if (resultado.errores.length > 0) {
      return responder(
        {
          error: "El archivo contiene errores.",
          errores: resultado.errores,
        },
        400
      );
    }

    if (
      resultado.equipos.length < 1 ||
      resultado.equipos.length > 500
    ) {
      return responder(
        {
          error:
            "Se permiten entre 1 y 500 equipos por importación.",
        },
        400
      );
    }

    // =====================================================
    // 5. CONSULTAR PRODUCTOS Y BODEGAS
    // =====================================================

    const [productosRes, bodegasRes] = await Promise.all([
      supabase
        .from("productos")
        .select("id,control_inventario"),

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
            "No fue posible consultar productos y bodegas.",
        },
        500
      );
    }

    // =====================================================
    // 6. PREPARAR PRODUCTOS Y BODEGAS
    // =====================================================

    const productos = new Map(
      (productosRes.data ?? []).map((producto) => [
        producto.id,
        producto,
      ])
    );

    // Cada bodega se identifica por su código único.
    //
    // CAL    = E-TELECOM Calama
    // STG    = E-TELECOM Santiago
    // ER-CAL = E-RENTALS Calama
    // ER-STG = E-RENTALS Santiago

    const bodegas = new Map(
      (bodegasRes.data ?? [])
        .filter((bodega) => bodega.activa === true)
        .map((bodega) => [
          bodega.codigo.trim().toUpperCase(),
          bodega,
        ])
    );

    const errores: string[] = [];
    const series = new Set<string>();
    const codigos = new Set<string>();

    // =====================================================
    // 7. VALIDAR Y PREPARAR EQUIPOS
    // =====================================================

    const equipos = resultado.equipos.map((equipo) => {
      // Validar producto
      const producto = productos.get(
        equipo.producto_id
      );

      if (
        !producto ||
        producto.control_inventario !== "serie"
      ) {
        errores.push(
          `Fila ${equipo.fila}: producto inexistente o no serializado (${equipo.producto_id}).`
        );
      }

      // Validar bodega mediante código único
      const codigoBodega = equipo.bodega
        .trim()
        .toUpperCase();

      const bodega = bodegas.get(codigoBodega);

      if (!bodega) {
        errores.push(
          `Fila ${equipo.fila}: código de bodega inexistente o inactivo (${equipo.bodega}). Códigos válidos: CAL, STG, ER-CAL, ER-STG.`
        );
      }

      // Normalizar serie
      const serie = equipo.numero_serie
        .trim()
        .toUpperCase();

      if (!serie) {
        errores.push(
          `Fila ${equipo.fila}: falta el número de serie.`
        );
      } else if (series.has(serie)) {
        errores.push(
          `Fila ${equipo.fila}: número de serie duplicado (${serie}).`
        );
      }

      if (serie) {
        series.add(serie);
      }

      // Normalizar código interno
      const codigo = equipo.codigo_interno
        .trim()
        .toUpperCase();

      if (codigo) {
        if (codigos.has(codigo)) {
          errores.push(
            `Fila ${equipo.fila}: código interno duplicado (${codigo}).`
          );
        }

        codigos.add(codigo);
      }

      // Validar condición
      const condicion = equipo.condicion
        .trim()
        .toUpperCase();

      if (!["NUEVO", "USADO"].includes(condicion)) {
        errores.push(
          `Fila ${equipo.fila}: condición inválida.`
        );
      }

      // Preparar datos para la función SQL
      return {
        producto_id: equipo.producto_id,
        numero_serie: serie,
        bodega_id: bodega?.id ?? null,
        condicion,
        codigo_interno: codigo || null,
        observaciones:
          equipo.observaciones.trim() || null,
      };
    });

    // =====================================================
    // 8. DETENER IMPORTACIÓN SI EXISTEN ERRORES
    // =====================================================

    if (errores.length > 0) {
      return responder(
        {
          error: "La importación contiene errores.",
          errores,
        },
        400
      );
    }

    // =====================================================
    // 9. EJECUTAR IMPORTACIÓN MASIVA
    // =====================================================

    // Una única llamada RPC.
    // La función SQL debe realizar los ingresos y
    // registrar los historiales en una transacción.
    //
    // IMPORTANTE:
    // La función SQL debe asignar empresa_propietaria_id
    // según la bodega seleccionada.

    const { data, error } = await supabase.rpc(
      "importar_equipos_serializados",
      {
        p_equipos: equipos,
      }
    );

    if (error) {
      console.error(
        "Error RPC importación:",
        error
      );

      return responder(
        {
          error:
            "No se pudo completar la importación. Verifica que los equipos no estén registrados previamente y que la función SQL esté correctamente configurada.",
        },
        409
      );
    }

    // =====================================================
    // 10. VERIFICAR RESULTADO
    // =====================================================

    if (
      !Array.isArray(data) ||
      data.length !== equipos.length
    ) {
      console.error(
        "Resultado inesperado de importación:",
        {
          esperados: equipos.length,
          recibidos: data,
        }
      );

      return responder(
        {
          error:
            "La operación devolvió un resultado inesperado. Verifica las existencias antes de volver a importar.",
        },
        500
      );
    }

    // =====================================================
    // 11. RESPUESTA EXITOSA
    // =====================================================

    return responder({
      exito: true,
      total: data.length,
      mensaje:
        "Equipos importados correctamente.",
    });
  } catch (error) {
    console.error(
      "Error confirmando importación:",
      error
    );

    return responder(
      {
        error:
          "No fue posible procesar la importación.",
      },
      400
    );
  }
};