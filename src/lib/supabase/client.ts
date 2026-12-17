import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "./database.types";
import { obterUrlEChaveSupabase } from "./env";

export function criarClienteNavegador() {
  const { url, chaveAnonima } = obterUrlEChaveSupabase();
  return createBrowserClient<Database>(url, chaveAnonima);
}
