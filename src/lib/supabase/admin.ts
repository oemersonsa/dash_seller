import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

// service_role contorna a RLS: usar so no servidor, nunca no navegador.
export function criarClienteAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chaveServico = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !chaveServico) {
    throw new Error(
      "Supabase admin não configurado: defina NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY em .env.local.",
    );
  }
  return createClient<Database>(url, chaveServico, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
