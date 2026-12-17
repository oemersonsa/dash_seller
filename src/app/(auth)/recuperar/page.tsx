import { FormularioRecuperar } from "@/features/auth/components/formulario-recuperar";

export default function PaginaRecuperar() {
  return (
    <>
      <h1 className="text-2xl font-semibold text-tinta">Recuperar senha</h1>
      <p className="mt-2 mb-6 text-tinta/70">
        Informe seu e-mail para receber um link de redefinição.
      </p>
      <FormularioRecuperar />
    </>
  );
}
