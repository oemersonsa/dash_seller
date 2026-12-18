import type { ReactNode } from "react";

export default function LayoutAuth({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-4 flex flex-col items-center gap-2">
          <img
            src="/images/icone-dash-seller.png"
            alt=""
            className="size-11 rounded-lg object-cover"
          />
          <p className="font-semibold text-tinta">Dash Seller</p>
        </div>
        <section className="rounded-md border border-tinta/10 bg-superficie p-6">
          {children}
        </section>
      </div>
    </main>
  );
}
