import { TrendingUp } from "lucide-react";
import type { ReactNode } from "react";

export default function LayoutAuth({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-4 flex flex-col items-center gap-2">
          <span className="flex size-11 items-center justify-center rounded-md bg-primaria text-superficie">
            <TrendingUp size={24} aria-hidden="true" />
          </span>
          <p className="font-semibold text-tinta">Controle de vendas</p>
        </div>
        <section className="rounded-md border border-tinta/10 bg-superficie p-6">
          {children}
        </section>
      </div>
    </main>
  );
}
