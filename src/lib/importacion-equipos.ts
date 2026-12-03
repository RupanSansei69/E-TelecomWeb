import ExcelJS from "exceljs";
import { Buffer } from "node:buffer";

export type EquipoImportacion = {
  fila: number;
  producto_id: string;
  numero_serie: string;
  bodega: string;
  condicion: string;
  codigo_interno: string;
  observaciones: string;
};

export type ResultadoLectura = {
  equipos: EquipoImportacion[];
  errores: string[];
};

const COLUMNAS = [
  "producto_id",
  "numero_serie",
  "bodega",
  "condicion",
  "codigo_interno",
  "observaciones",
];

function textoCelda(valor: ExcelJS.CellValue): string {
  if (valor === null || valor === undefined) return "";

  if (typeof valor === "object") {
    if ("text" in valor) return String(valor.text ?? "").trim();
    if ("result" in valor) return String(valor.result ?? "").trim();
    return "";
  }

  return String(valor).trim();
}

export async function leerExcelEquipos(
  archivo: ArrayBuffer
): Promise<ResultadoLectura> {
  const workbook = new ExcelJS.Workbook();
const contenido = Buffer.from(archivo);

await workbook.xlsx.load(
  contenido as unknown as Parameters<typeof workbook.xlsx.load>[0]
);

  const hoja = workbook.worksheets[0];

  if (!hoja) {
    return {
      equipos: [],
      errores: ["El archivo Excel no contiene hojas."],
    };
  }

  const errores: string[] = [];
  const equipos: EquipoImportacion[] = [];

  const encabezados = COLUMNAS.map((_, indice) =>
    textoCelda(hoja.getRow(1).getCell(indice + 1).value).toLowerCase()
  );

  COLUMNAS.forEach((columna, indice) => {
    if (encabezados[indice] !== columna) {
      errores.push(
        `Columna ${indice + 1}: se esperaba "${columna}".`
      );
    }
  });

  if (errores.length > 0) {
    return { equipos, errores };
  }

  const series = new Set<string>();
  const codigos = new Set<string>();

  for (let numeroFila = 2; numeroFila <= hoja.rowCount; numeroFila++) {
    const fila = hoja.getRow(numeroFila);

    const valores = COLUMNAS.map((_, indice) =>
      textoCelda(fila.getCell(indice + 1).value)
    );

    if (valores.every((valor) => valor === "")) continue;

    const equipo: EquipoImportacion = {
      fila: numeroFila,
      producto_id: valores[0],
      numero_serie: valores[1].toUpperCase(),
      bodega: valores[2],
      condicion: valores[3].toUpperCase(),
      codigo_interno: valores[4].toUpperCase(),
      observaciones: valores[5],
    };

    if (!equipo.producto_id) {
      errores.push(`Fila ${numeroFila}: falta el producto.`);
    }

    if (!equipo.numero_serie) {
      errores.push(`Fila ${numeroFila}: falta el número de serie.`);
    } else if (equipo.numero_serie.length > 120) {
      errores.push(`Fila ${numeroFila}: la serie supera 120 caracteres.`);
    } else if (series.has(equipo.numero_serie)) {
      errores.push(
        `Fila ${numeroFila}: número de serie duplicado en el Excel (${equipo.numero_serie}).`
      );
    }

    if (equipo.numero_serie) series.add(equipo.numero_serie);

    if (!equipo.bodega) {
      errores.push(`Fila ${numeroFila}: falta la bodega.`);
    }

    if (!["NUEVO", "USADO"].includes(equipo.condicion)) {
      errores.push(
        `Fila ${numeroFila}: la condición debe ser NUEVO o USADO.`
      );
    }

    if (equipo.codigo_interno.length > 120) {
      errores.push(
        `Fila ${numeroFila}: el código interno supera 120 caracteres.`
      );
    }

    if (equipo.codigo_interno) {
      if (codigos.has(equipo.codigo_interno)) {
        errores.push(
          `Fila ${numeroFila}: código interno duplicado (${equipo.codigo_interno}).`
        );
      }
      codigos.add(equipo.codigo_interno);
    }

    equipos.push(equipo);
  }

  if (equipos.length === 0) {
    errores.push("El Excel no contiene equipos para importar.");
  }

  if (equipos.length > 500) {
    errores.push("Solo se permiten hasta 500 equipos por importación.");
  }

  return { equipos, errores };
}