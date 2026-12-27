import { ABAS, type Aba } from '../dominio/rotas';

export function BarraInferior({ atual }: { atual: Aba }) {
  return (
    <nav className="barra" aria-label="Principal">
      {ABAS.map((r) => (
        <a key={r.id} href={r.hash} aria-current={r.id === atual ? 'page' : undefined}>
          {r.nome}
        </a>
      ))}
    </nav>
  );
}
