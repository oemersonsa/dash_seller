import { FormularioLogin } from "@/features/auth/components/formulario-login";

export default async function PaginaLogin({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; erro?: string }>;
}) {
  const { next, erro } = await searchParams;

  return (
    <>
      <h1 className="text-2xl font-semibold text-tinta">Entrar</h1>
      <p className="mt-2 mb-6 text-tinta/70">
        Acesse o painel de controle de vendas.
      </p>
      {erro === "link-invalido" ? (
        <p
          role="alert"
          className="mb-4 rounded-md border border-negativo bg-superficie px-3 py-2 text-sm text-negativo"
        >
          O link é inválido ou expirou. Entre com seu e-mail e senha ou
          solicite um novo link de recuperação.
        </p>
      ) : null}
      {erro === "sem-perfil" ? (
        <p
          role="alert"
          className="mb-4 rounded-md border border-atencao bg-superficie px-3 py-2 text-sm text-atencao"
        >
          Sua conta está sem perfil ativo. Fale com um administrador.
        </p>
      ) : null}
      <FormularioLogin proximo={next} />
    </>
  );
}
