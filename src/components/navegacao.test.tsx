import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Navegacao } from "./navegacao";

vi.mock("next/navigation", () => ({
  usePathname: () => "/pedidos",
}));

describe("navegacao", () => {
  it("mostra os itens principais e os extras do menu Mais", () => {
    const html = renderToString(<Navegacao />);
    expect(html).toContain("Painel");
    expect(html).toContain("Pedidos");
    expect(html).toContain("Importar");
    expect(html).toContain("Metas");
    expect(html).toContain("Mais");
    expect(html).toContain("Devoluções");
    expect(html).toContain("Pendências");
    expect(html).toContain("Produtos");
    expect(html).toContain("Relatórios");
    expect(html).toContain("Usuários");
  });

  it("mostra o usuario logado na lateral", () => {
    const html = renderToString(
      <Navegacao
        usuario={{ email: "admin@exemplo.com", papel: "admin" }}
      />,
    );
    expect(html).toContain("admin@exemplo.com");
    expect(html).toContain("Admin");
  });

  it("marca a rota atual com aria-current", () => {
    const html = renderToString(<Navegacao />);
    expect(html).toContain('href="/pedidos"');
    expect(html).toContain('aria-current="page"');
  });
});
