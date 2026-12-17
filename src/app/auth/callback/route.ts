import { NextResponse, type NextRequest } from "next/server";
import { criarClienteServidor } from "@/lib/supabase/server";

function caminhoSeguro(valor: string | null) {
  if (!valor || !valor.startsWith("/") || valor.startsWith("//")) {
    return "/painel";
  }
  return valor;
}

export async function GET(request: NextRequest) {
  const codigo = request.nextUrl.searchParams.get("code");
  const proximo = caminhoSeguro(
    request.nextUrl.searchParams.get("next") ?? "/painel",
  );

  const destinoErro = new URL("/login", request.url);
  destinoErro.searchParams.set("erro", "link-invalido");

  if (!codigo) {
    return NextResponse.redirect(destinoErro);
  }

  const supabase = await criarClienteServidor();
  const { error } = await supabase.auth.exchangeCodeForSession(codigo);
  if (error) {
    return NextResponse.redirect(destinoErro);
  }

  return NextResponse.redirect(new URL(proximo, request.url));
}
