"use client";

import {
  Ellipsis,
  FileText,
  LayoutDashboard,
  LogOut,
  Package,
  Receipt,
  RotateCcw,
  Target,
  TrendingUp,
  TriangleAlert,
  Upload,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { rotulosPapel, type PapelUsuario } from "@/domain/papeis";
import { cn } from "@/lib/utils";

export type UsuarioNavegacao = {
  email: string;
  papel: PapelUsuario;
};

type ItemNavegacao = {
  href: string;
  rotulo: string;
  icone: LucideIcon;
};

const itensPrincipais: ItemNavegacao[] = [
  { href: "/painel", rotulo: "Painel", icone: LayoutDashboard },
  { href: "/pedidos", rotulo: "Pedidos", icone: Receipt },
  { href: "/importar", rotulo: "Importar", icone: Upload },
  { href: "/metas", rotulo: "Metas", icone: Target },
];

const itensMais: ItemNavegacao[] = [
  { href: "/devolucoes", rotulo: "Devoluções", icone: RotateCcw },
  { href: "/pendencias", rotulo: "Pendências", icone: TriangleAlert },
  { href: "/produtos", rotulo: "Produtos", icone: Package },
  { href: "/relatorios", rotulo: "Relatórios", icone: FileText },
  { href: "/usuarios", rotulo: "Usuários", icone: Users },
];

function estaAtivo(caminho: string, href: string) {
  return caminho === href || caminho.startsWith(`${href}/`);
}

export function Navegacao({ usuario }: { usuario?: UsuarioNavegacao }) {
  const caminho = usePathname() ?? "";
  const [maisAberto, setMaisAberto] = useState(false);
  const rotaMaisAtiva = itensMais.some((item) => estaAtivo(caminho, item.href));
  const todosItens = [...itensPrincipais, ...itensMais];

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-tinta/10 bg-superficie print:hidden md:flex">
        <div className="flex h-16 items-center gap-3 border-b border-tinta/10 px-4">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primaria text-superficie">
            <TrendingUp size={20} aria-hidden="true" />
          </span>
          <span className="leading-tight">
            <span className="block font-semibold text-tinta">
              Controle de vendas
            </span>
            <span className="block text-xs text-tinta/60">Marketplaces</span>
          </span>
        </div>
        <nav aria-label="Principal" className="flex flex-col gap-1 p-3">
          {todosItens.map((item) => {
            const ativo = estaAtivo(caminho, item.href);
            const Icone = item.icone;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={ativo ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-3 rounded-md px-3 text-sm font-medium",
                  ativo
                    ? "bg-primaria text-superficie"
                    : "text-tinta hover:bg-fundo",
                )}
              >
                <Icone size={20} aria-hidden="true" />
                {item.rotulo}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto border-t border-tinta/10">
          {usuario ? (
            <div className="border-b border-tinta/10 px-4 py-3">
              <p className="truncate text-sm font-medium text-tinta">
                {usuario.email}
              </p>
              <p className="text-xs text-tinta/60">
                {rotulosPapel[usuario.papel]}
              </p>
            </div>
          ) : null}
          <form action="/auth/signout" method="post" className="p-3">
            <button
              type="submit"
              className="flex min-h-11 w-full items-center gap-3 rounded-md px-3 text-sm font-medium text-tinta hover:bg-fundo"
            >
              <LogOut size={20} aria-hidden="true" />
              Sair
            </button>
          </form>
        </div>
      </aside>

      {maisAberto ? (
        <div
          id="menu-mais"
          className="fixed inset-x-0 bottom-16 z-40 border-t border-tinta/10 bg-superficie print:hidden md:hidden"
        >
          {usuario ? (
            <div className="border-b border-tinta/10 px-4 py-3">
              <p className="truncate text-sm font-medium text-tinta">
                {usuario.email}
              </p>
              <p className="text-xs text-tinta/60">
                {rotulosPapel[usuario.papel]}
              </p>
            </div>
          ) : null}
          <nav aria-label="Mais" className="flex flex-col">
            {itensMais.map((item) => {
              const ativo = estaAtivo(caminho, item.href);
              const Icone = item.icone;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={ativo ? "page" : undefined}
                  onClick={() => setMaisAberto(false)}
                  className={cn(
                    "flex min-h-11 items-center gap-3 border-b border-tinta/10 px-4 text-sm last:border-b-0",
                    ativo
                      ? "bg-fundo font-semibold text-primaria"
                      : "text-tinta",
                  )}
                >
                  <Icone size={20} aria-hidden="true" />
                  {item.rotulo}
                </Link>
              );
            })}
          </nav>
          <form action="/auth/signout" method="post">
            <button
              type="submit"
              className="flex min-h-11 w-full items-center gap-3 px-4 text-sm text-tinta"
            >
              <LogOut size={20} aria-hidden="true" />
              Sair
            </button>
          </form>
        </div>
      ) : null}

      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 z-40 flex border-t border-tinta/10 bg-superficie pb-[env(safe-area-inset-bottom)] print:hidden md:hidden"
      >
        {itensPrincipais.map((item) => {
          const ativo = estaAtivo(caminho, item.href);
          const Icone = item.icone;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={ativo ? "page" : undefined}
              className={cn(
                "flex min-h-11 flex-1 flex-col items-center justify-center gap-1 px-1 py-1.5 text-[11px] font-medium",
                ativo ? "text-primaria" : "text-tinta/70",
              )}
            >
              <Icone size={20} aria-hidden="true" />
              {item.rotulo}
            </Link>
          );
        })}
        <button
          type="button"
          aria-expanded={maisAberto}
          aria-controls="menu-mais"
          onClick={() => setMaisAberto((aberto) => !aberto)}
          className={cn(
            "flex min-h-11 flex-1 flex-col items-center justify-center gap-1 px-1 py-1.5 text-[11px] font-medium",
            maisAberto || rotaMaisAtiva ? "text-primaria" : "text-tinta/70",
          )}
        >
          {maisAberto ? (
            <X size={20} aria-hidden="true" />
          ) : (
            <Ellipsis size={20} aria-hidden="true" />
          )}
          Mais
        </button>
      </nav>
    </>
  );
}
