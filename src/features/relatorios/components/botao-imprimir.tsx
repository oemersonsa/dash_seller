"use client";

export function BotaoImprimir() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="flex min-h-11 items-center justify-center rounded-md border border-tinta/20 bg-superficie px-4 font-medium text-tinta hover:bg-fundo"
    >
      Imprimir / PDF
    </button>
  );
}
