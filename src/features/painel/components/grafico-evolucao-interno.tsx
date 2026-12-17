"use client";

import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatarCentavos } from "@/domain/dinheiro";
import type { PontoSerie } from "../queries";

function formatarEixoReais(centavos: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(centavos / 100);
}

function rotuloDiaMens(iso: string): string {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
}

export default function GraficoEvolucaoInterno({
  dados,
  mostrarMargem,
}: {
  dados: PontoSerie[];
  mostrarMargem: boolean;
}) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <LineChart data={dados} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
        <CartesianGrid stroke="rgba(22,33,46,0.08)" vertical={false} />
        <XAxis
          dataKey="rotulo"
          tickFormatter={rotuloDiaMens}
          tick={{ fill: "#16212E", fontSize: 12 }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          tickFormatter={(valor: number) => formatarEixoReais(valor)}
          tick={{ fill: "#16212E", fontSize: 12 }}
          axisLine={false}
          tickLine={false}
          width={72}
        />
        <Tooltip
          formatter={(valor, nome) => [
            typeof valor === "number" ? formatarCentavos(valor) : "—",
            nome,
          ]}
          labelFormatter={(rotulo) =>
            `desde ${rotuloDiaMens(String(rotulo))}`
          }
          contentStyle={{
            backgroundColor: "#FFFFFF",
            border: "1px solid rgba(22,33,46,0.15)",
            borderRadius: 6,
            color: "#16212E",
          }}
        />
        <Legend formatter={(valor: string) => valor} />
        <Line
          type="monotone"
          dataKey="atual_liquido"
          name="Atual (líquido)"
          stroke="#2546A8"
          strokeWidth={2}
          dot={false}
        />
        <Line
          type="monotone"
          dataKey="anterior_liquido"
          name="Anterior (líquido)"
          stroke="#16212E"
          strokeWidth={1.5}
          strokeDasharray="5 5"
          dot={false}
        />
        {mostrarMargem ? (
          <Line
            type="monotone"
            dataKey="atual_margem"
            name="Atual (margem)"
            stroke="#0E7452"
            strokeWidth={2}
            dot={false}
          />
        ) : null}
      </LineChart>
    </ResponsiveContainer>
  );
}
