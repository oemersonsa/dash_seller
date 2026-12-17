import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { Navegacao } from "@/components/navegacao";
import { criarClienteServidor } from "@/lib/supabase/server";

export default async function LayoutAplicativo({
  children,
}: {
  children: ReactNode;
}) {
  const supabase = await criarClienteServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login");
  }

  return (
    <>
      <Navegacao />
      <div className="md:pl-60">
        <main className="mx-auto w-full max-w-6xl px-4 py-6 pb-28 md:pb-6">
          {children}
        </main>
      </div>
    </>
  );
}
