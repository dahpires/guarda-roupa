interface Props<T> {
  titulo: string;
  opcoes: { id: T; nome: string; hex?: string }[];
  marcadas: (T | undefined)[];
  aoTocar: (id: T) => void;
  faixa?: boolean;
  semTitulo?: boolean;
}

/** Grupo de botões de toque; substitui as listas suspensas. */
export function Opcoes<T extends string | number>({ titulo, opcoes, marcadas, aoTocar, faixa, semTitulo }: Props<T>) {
  return (
    <fieldset className={faixa ? 'opcoes faixa' : 'opcoes'}>
      <legend className={semTitulo ? 'so-leitor' : undefined}>{titulo}</legend>
      <div>
        {opcoes.map((o) => (
          <button key={o.id} type="button" aria-pressed={marcadas.includes(o.id)} onClick={() => aoTocar(o.id)}>
            {o.hex && <span className="bolinha" style={{ background: o.hex }} />}
            {o.nome}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

