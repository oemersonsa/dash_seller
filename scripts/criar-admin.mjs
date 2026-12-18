// Cria (ou redefine a senha de) o usuario admin inicial.
// Uso:
//   $env:ADMIN_EMAIL="voce@exemplo.com"; $env:ADMIN_PASSWORD="senha-forte"
//   pnpm admin:criar
// Le SUPABASE_SERVICE_ROLE_KEY e a URL de .env.local (ou --env-file=...).
import { existsSync, readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

function lerArquivoEnv(caminho) {
  const valores = {};
  if (!existsSync(caminho)) return valores;
  for (const linha of readFileSync(caminho, "utf8").split(/\r?\n/)) {
    const match = linha.match(/^([^#=]+)=(.*)$/);
    if (match) valores[match[1].trim()] = match[2].trim();
  }
  return valores;
}

const argumento = (nome) =>
  process.argv.find((arg) => arg.startsWith(`${nome}=`))?.split("=")[1];

const caminhoEnv = argumento("--env-file") ?? ".env.local";
const doArquivo = lerArquivoEnv(caminhoEnv);
const obter = (nome) => process.env[nome] ?? doArquivo[nome] ?? "";

const url = obter("NEXT_PUBLIC_SUPABASE_URL");
const chaveServico = obter("SUPABASE_SERVICE_ROLE_KEY");
const email = (argumento("--email") ?? obter("ADMIN_EMAIL") ?? "")
  .trim()
  .toLowerCase();
const senha = argumento("--senha") ?? obter("ADMIN_PASSWORD") ?? "";
const nome = argumento("--nome") ?? obter("ADMIN_NOME") ?? "";

if (!url || !chaveServico) {
  console.error(
    "Faltam NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY em " +
      caminhoEnv +
      ". Rode `supabase start` (local) ou copie as chaves do painel (remoto).",
  );
  process.exit(1);
}
if (!email || !senha) {
  console.error(
    "Informe ADMIN_EMAIL e ADMIN_PASSWORD (variaveis de ambiente ou --email=/--senha=).",
  );
  process.exit(1);
}

const admin = createClient(url, chaveServico, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const { data: lista, error: erroListar } = await admin.auth.admin.listUsers({
  perPage: 1000,
});
if (erroListar) {
  console.error("Erro ao listar usuarios:", erroListar.message);
  process.exit(1);
}

const existente = lista.users.find(
  (usuario) => usuario.email?.toLowerCase() === email,
);
const nomeFinal = nome || existente?.user_metadata?.nome || email.split("@")[0];

let usuarioId;
if (existente) {
  const { data, error } = await admin.auth.admin.updateUserById(
    existente.id,
    {
      password: senha,
      email_confirm: true,
      user_metadata: {
        ...(existente.user_metadata ?? {}),
        nome: nomeFinal,
        papel: "admin",
      },
    },
  );
  if (error) {
    console.error("Erro ao atualizar usuario:", error.message);
    process.exit(1);
  }
  usuarioId = data.user.id;
  console.log("Senha redefinida para usuario existente.");
} else {
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: senha,
    email_confirm: true,
    user_metadata: { nome: nomeFinal, papel: "admin" },
  });
  if (error) {
    console.error("Erro ao criar usuario:", error.message);
    process.exit(1);
  }
  usuarioId = data.user.id;
  console.log("Usuario criado.");
}

// O trigger cria o perfil no cadastro; o upsert garante papel/nome
// mesmo se o usuario ja existia com outro papel.
const { error: erroPerfil } = await admin
  .from("perfis_usuario")
  .upsert(
    { id: usuarioId, nome: nomeFinal, papel: "admin", ativo: true },
    { onConflict: "id" },
  );
if (erroPerfil) {
  console.error("Erro ao gravar perfil admin:", erroPerfil.message);
  process.exit(1);
}

console.log(`Admin pronto: ${email}`);
console.log("Entre no app com esse e-mail e a senha definida.");
