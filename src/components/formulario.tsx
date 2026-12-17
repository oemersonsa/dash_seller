export function Campo({
  id,
  rotulo,
  nome,
  tipo,
  completar,
  defaultValue,
}: {
  id: string;
  rotulo: string;
  nome: string;
  tipo: string;
  completar: string;
  defaultValue?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium text-tinta">
        {rotulo}
      </label>
      <input
        id={id}
        name={nome}
        type={tipo}
        autoComplete={completar}
        defaultValue={defaultValue}
        required
        className="mt-1 flex min-h-11 w-full rounded-md border border-tinta/20 bg-superficie px-3 text-tinta placeholder:text-tinta/40"
      />
    </div>
  );
}

export function Alerta({
  tipo,
  children,
}: {
  tipo: "erro" | "sucesso";
  children: string;
}) {
  return (
    <p
      role={tipo === "erro" ? "alert" : "status"}
      className={
        tipo === "erro"
          ? "rounded-md border border-negativo bg-superficie px-3 py-2 text-sm text-negativo"
          : "rounded-md border border-positivo bg-superficie px-3 py-2 text-sm text-positivo"
      }
    >
      {children}
    </p>
  );
}

export function BotaoEnviar({
  rotulo,
  rotuloPendente,
  pendente,
}: {
  rotulo: string;
  rotuloPendente: string;
  pendente: boolean;
}) {
  return (
    <button
      type="submit"
      disabled={pendente}
      className="flex min-h-11 w-full items-center justify-center rounded-md bg-primaria px-4 font-semibold text-superficie hover:opacity-90 disabled:cursor-wait disabled:opacity-70"
    >
      {pendente ? rotuloPendente : rotulo}
    </button>
  );
}

export function CampoSelecao({
  id,
  rotulo,
  nome,
  opcoes,
}: {
  id: string;
  rotulo: string;
  nome: string;
  opcoes: { valor: string; rotulo: string }[];
}) {
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium text-tinta">
        {rotulo}
      </label>
      <select
        id={id}
        name={nome}
        required
        defaultValue=""
        className="mt-1 flex min-h-11 w-full rounded-md border border-tinta/20 bg-superficie px-3 text-tinta"
      >
        <option value="" disabled>
          Selecione
        </option>
        {opcoes.map((opcao) => (
          <option key={opcao.valor} value={opcao.valor}>
            {opcao.rotulo}
          </option>
        ))}
      </select>
    </div>
  );
}
