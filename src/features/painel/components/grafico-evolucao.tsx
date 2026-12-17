"use client";

import dynamic from "next/dynamic";
import type { PontoSerie } from "../queries";

const GraficoInterno = dynamic(
  () => import("./grafico-evolucao-interno"),
  { ssr: false },
);

export function GraficoEvolucao({
  dados,
  mostrarMargem,
}: {
  dados: PontoSerie[];
  mostrarMargem: boolean;
}) {
  return <GraficoInterno dados={dados} mostrarMargem={mostrarMargem} />;
}


