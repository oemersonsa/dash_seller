// Papeis definidos em docs/01-produto.md.
export const papeisUsuario = [
  "admin",
  "gerente",
  "operador",
  "leitor",
] as const;

export type PapelUsuario = (typeof papeisUsuario)[number];

export const rotulosPapel: Record<PapelUsuario, string> = {
  admin: "Admin",
  gerente: "Gerente",
  operador: "Operador",
  leitor: "Leitor",
};

// Quem enxerga custo e margem: operador fica de fora (docs/01-produto.md).
export function papelVeCusto(papel: PapelUsuario): boolean {
  return papel !== "operador";
}

// Quem edita custos, impostos e metas: admin e gerente.
export function papelEditaCatalogo(papel: PapelUsuario): boolean {
  return papel === "admin" || papel === "gerente";
}
