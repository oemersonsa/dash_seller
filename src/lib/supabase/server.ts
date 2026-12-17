import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "./database.types";
import { obterUrlEChaveSupabase } from "./env";

export async function criarClienteServidor() {
  const cookieStore = await cookies();
  const { url, chaveAnonima } = obterUrlEChaveSupabase();

  return createServerClient<Database>(url, chaveAnonima, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesParaDefinir) {
        try {
          cookiesParaDefinir.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Em Server Component os cookies não são graváveis; o proxy renova a sessão.
        }
      },
    },
  });
}
