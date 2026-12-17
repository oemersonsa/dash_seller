import type { ReactNode } from "react";

export default function LayoutAuth({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <p className="mb-4 text-center font-semibold text-tinta">
          Controle de vendas
        </p>
        <section className="rounded-md border border-tinta/10 bg-superficie p-6">
          {children}
        </section>
      </div>
    </main>
  );
}
