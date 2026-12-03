import type { APIRoute } from "astro";
import { createSupabaseServerClient } from "../../lib/supabase-server";

export const prerender = false;

export const POST: APIRoute = async (context) => {
  const origin = new URL(context.request.url).origin;
  const referer = context.request.headers.get("origin");

  if (referer !== origin) {
    return new Response("Solicitud no autorizada.", {
      status: 403,
    });
  }

  const supabase = createSupabaseServerClient(context);

  const { error } = await supabase.auth.signOut({
    scope: "local",
  });

  if (error) {
    return new Response("No se pudo cerrar la sesión.", {
      status: 500,
    });
  }

  return context.redirect("/admin/login", 303);
};