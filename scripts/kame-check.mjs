import { createKameAuth, KameAuthError } from "../src/lib/kame/auth.mjs";

try {
  await createKameAuth().getToken();
  console.log("OK: Kame aceptó las credenciales y devolvió un token Bearer válido.");
  console.log("Prueba de autenticación únicamente. No se consultaron productos ni se registraron ventas.");
} catch (error) {
  // No imprimir secretos, respuestas completas ni el token.
  if (error instanceof KameAuthError) {
    console.error("No se pudo autenticar:", error.code, error.status ?? "");
  } else {
    console.error("No se pudo autenticar: error inesperado.");
  }
  process.exitCode = 1;
}
