import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "./database.types";
import { obterUrlEChaveSupabase } from "./env";

const paginasPublicas = ["/login", "/recuperar", "/redefinir", "/auth/callback"];

export async function atualizarSessao(
  request: NextRequest,
): Promise<NextResponse> {
  let resposta = NextResponse.next({ request });

  // Sem cookie de sessao, nao chama o Auth: publicas passam e
  // protegidas vao direto para o login.
  const temCookieSessao = request.cookies
    .getAll()
    .some((cookie) => cookie.name.includes("-auth-token"));
  if (!temCookieSessao) {
    const caminhoLocal = request.nextUrl.pathname;
    const ehLeituraLocal =
      request.method === "GET" || request.method === "HEAD";
    const ehPublicaLocal = paginasPublicas.some(
      (pagina) =>
        caminhoLocal === pagina || caminhoLocal.startsWith(`${pagina}/`),
    );
    if (!ehPublicaLocal && ehLeituraLocal) {
      const destino = new URL("/login", request.url);
      if (caminhoLocal !== "/") {
        destino.searchParams.set("next", caminhoLocal);
      }
      return NextResponse.redirect(destino);
    }
    return resposta;
  }

  const { url, chaveAnonima } = obterUrlEChaveSupabase();

  const supabase = createServerClient<Database>(url, chaveAnonima, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesParaDefinir) {
        cookiesParaDefinir.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        resposta = NextResponse.next({ request });
        cookiesParaDefinir.forEach(({ name, value, options }) => {
          resposta.cookies.set(name, value, options);
        });
      },
    },
  });

  // getUser valida o token no servidor de auth; getSession lê só o cookie local.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const caminho = request.nextUrl.pathname;
  const ehLeitura = request.method === "GET" || request.method === "HEAD";
  const ehPaginaPublica = paginasPublicas.some(
    (pagina) => caminho === pagina || caminho.startsWith(`${pagina}/`),
  );

  if (!user && !ehPaginaPublica && ehLeitura) {
    const destino = new URL("/login", request.url);
    if (caminho !== "/") {
      destino.searchParams.set("next", caminho);
    }
    return NextResponse.redirect(destino);
  }

  const loginComAviso =
    caminho === "/login" &&
    request.nextUrl.searchParams.get("erro") === "sem-perfil";

  if (
    user &&
    ehLeitura &&
    !loginComAviso &&
    (caminho === "/" || caminho === "/login" || caminho === "/recuperar")
  ) {
    return NextResponse.redirect(new URL("/painel", request.url));
  }

  return resposta;
}
