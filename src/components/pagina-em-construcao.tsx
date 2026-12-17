export default function PaginaEmConstrucao({
  titulo,
  descricao,
}: {
  titulo: string;
  descricao: string;
}) {
  return (
    <>
      <h1 className="text-2xl font-semibold text-tinta">{titulo}</h1>
      <p className="mt-2 text-tinta/70">{descricao}</p>
    </>
  );
}
