import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { Navegacao } from "@/components/navegacao";
import { buscarPerfilAtual } from "@/lib/auth/perfil";

export default async function LayoutAplicativo({
  children,
}: {
  children: ReactNode;
}) {
  const perfil = await buscarPerfilAtual();
  if (!perfil?.ativo) {
    redirect("/login?erro=sem-perfil");
  }

  return (
    <>
      <Navegacao usuario={{ email: perfil.email, papel: perfil.papel }} />
      <div className="md:pl-60">
        <main className="mx-auto w-full max-w-6xl px-4 py-6 pb-28 md:pb-6">
          {children}
        </main>
      </div>
    </>
  );
}
