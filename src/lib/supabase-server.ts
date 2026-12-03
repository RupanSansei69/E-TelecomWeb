import { createServerClient } from "@supabase/ssr";
import type { APIContext } from "astro";

const supabaseUrl = import.meta.env.SUPABASE_URL;
const supabaseKey = import.meta.env.SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error("Faltan las credenciales de Supabase.");
}

export function createSupabaseServerClient(
  context: Pick<APIContext, "request" | "cookies">
) {
  const { request, cookies } = context;

  return createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        const cookieHeader = request.headers.get("cookie") ?? "";

        if (!cookieHeader) return [];

        return cookieHeader
          .split(";")
          .map((part) => {
            const separator = part.indexOf("=");

            if (separator === -1) return null;

            return {
              name: part.slice(0, separator).trim(),
              value: part.slice(separator + 1).trim(),
            };
          })
          .filter(
            (cookie): cookie is { name: string; value: string } =>
              cookie !== null && cookie.name.length > 0
          );
      },

      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          cookies.set(name, value, {
            ...options,
            path: options?.path ?? "/",
          });
        });
      },
    },
  });
}