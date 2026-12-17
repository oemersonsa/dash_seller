import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import PaginaInicial from "./page";

describe("pagina inicial", () => {
  it("renderiza o titulo", () => {
    const html = renderToString(<PaginaInicial />);
    expect(html).toContain("Controle de vendas de marketplaces");
  });
});
