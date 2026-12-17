import Link from "next/link";
import { FormularioRedefinir } from "@/features/auth/components/formulario-redefinir";
import { criarClienteServidor } from "@/lib/supabase/server";

export default async function PaginaRedefinir() {
  const supabase = await criarClienteServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <>
        <h1 className="text-2xl font-semibold text-tinta">Redefinir senha</h1>
        <p
          role="alert"
          className="mt-4 rounded-md border border-negativo bg-superficie px-3 py-2 text-sm text-negativo"
        >
          O link de recuperação expirou. Solicite um novo link para continuar.
        </p>
        <p className="mt-4 text-sm">
          <Link
            href="/recuperar"
            className="font-medium text-primaria underline-offset-4 hover:underline"
          >
            Solicitar novo link
          </Link>
        </p>
      </>
    );
  }

  return (
    <>
      <h1 className="text-2xl font-semibold text-tinta">Redefinir senha</h1>
      <p className="mt-2 mb-6 text-tinta/70">
        Escolha uma nova senha com pelo menos 8 caracteres.
      </p>
      <FormularioRedefinir />
    </>
  );
}
