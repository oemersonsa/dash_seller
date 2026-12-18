export default function Loading() {
  return (
    <div aria-busy="true" className="animate-pulse">
      <span className="sr-only">Carregando…</span>
      <div className="h-8 w-48 rounded-md bg-tinta/10" />
      <div className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
        <div className="h-24 rounded-md bg-tinta/10" />
        <div className="h-24 rounded-md bg-tinta/10" />
        <div className="h-24 rounded-md bg-tinta/10" />
        <div className="h-24 rounded-md bg-tinta/10" />
      </div>
      <div className="mt-4 h-72 rounded-md bg-tinta/10" />
      <div className="mt-4 h-40 rounded-md bg-tinta/10" />
    </div>
  );
}
