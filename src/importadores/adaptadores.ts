import { lojaIntegradaVendas } from "./loja-integrada-vendas";
import { mercadoLivreVendas } from "./mercado-livre-vendas";
import { sheinVendas } from "./shein-vendas";
import { shopeeVendas } from "./shopee-vendas";
import { tiktokVendas } from "./tiktok-vendas";
import type { Importador } from "./tipos";

export const adaptadores: Importador[] = [
  mercadoLivreVendas,
  shopeeVendas,
  tiktokVendas,
  sheinVendas,
  lojaIntegradaVendas,
];
