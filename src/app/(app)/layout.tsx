import type { ReactNode } from "react";
import { Navegacao } from "@/components/navegacao";

export default function LayoutAplicativo({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <>
      <Navegacao />
      <div className="md:pl-60">
        <main className="mx-auto w-full max-w-6xl px-4 py-6 pb-28 md:pb-6">
          {children}
        </main>
      </div>
    </>
  );
}
