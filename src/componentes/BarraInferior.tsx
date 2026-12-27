import { ROTAS, type Rota } from '../dominio/rotas';

export function BarraInferior({ atual }: { atual: Rota }) {
  return (
    <nav className="barra" aria-label="Principal">
      {ROTAS.map((r) => (
        <a key={r.id} href={r.hash} aria-current={r.id === atual ? 'page' : undefined}>
          {r.nome}
        </a>
      ))}
    </nav>
  );
}
