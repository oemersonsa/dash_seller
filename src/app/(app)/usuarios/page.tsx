import { AcoesUsuario } from "@/features/usuarios/components/acoes-usuario";
import { FormularioConvite } from "@/features/usuarios/components/formulario-convite";
import { buscarPerfilAtual, listarUsuarios } from "@/features/usuarios/queries";
import { rotulosPapel } from "@/features/usuarios/schemas";

export default async function PaginaUsuarios() {
  const atual = await buscarPerfilAtual();

  if (!atual?.ativo || atual.papel !== "admin") {
    return (
      <>
        <h1 className="text-2xl font-semibold text-tinta">Usuários</h1>
        <p
          role="alert"
          className="mt-4 rounded-md border border-atencao bg-superficie px-3 py-2 text-sm text-atencao"
        >
          Sem permissão: só administradores gerem usuários.
        </p>
      </>
    );
  }

  const usuarios = await listarUsuarios();

  return (
    <>
      <h1 className="text-2xl font-semibold text-tinta">Usuários</h1>
      <p className="mt-2 text-tinta/70">
        Convites, papéis e ativação de contas.
      </p>

      <div className="mt-6 max-w-md">
        <FormularioConvite />
      </div>

      <ul className="mt-6 flex flex-col gap-3">
        {usuarios.map((usuario) => (
          <li
            key={usuario.id}
            className="flex flex-col gap-3 rounded-md border border-tinta/10 bg-superficie p-4 md:flex-row md:items-center md:justify-between"
          >
            <div>
              <p className="font-medium text-tinta">{usuario.nome}</p>
              <p className="text-sm text-tinta/70">{usuario.email}</p>
              <p className="mt-1 text-sm text-tinta">
                {rotulosPapel[usuario.papel]}{" "}
                <span
                  className={
                    usuario.ativo
                      ? "font-medium text-positivo"
                      : "font-medium text-atencao"
                  }
                >
                  · {usuario.ativo ? "Ativo" : "Inativo"}
                </span>
              </p>
            </div>
            <AcoesUsuario
              usuario={usuario}
              ehProprio={usuario.id === atual.usuarioId}
            />
          </li>
        ))}
      </ul>
    </>
  );
}
