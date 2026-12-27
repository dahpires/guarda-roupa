import { CATEGORIAS, CORES, nomeDe } from '../dominio/opcoes';
import type { Peca } from '../dominio/tipos';
import { FotoPeca } from './FotoPeca';

export const nomeDaPeca = (p: Peca) =>
  [nomeDe(CATEGORIAS, p.categoria), nomeDe(CORES, p.corPrincipal), p.marca].filter(Boolean).join(', ') || 'Peça';

export function Colagem({ pecas }: { pecas: Peca[] }) {
  return (
    <div className="colagem">
      {pecas.map((p) => (
        <a key={p.id} href={`#/peca/${p.id}`}>
          <FotoPeca id={p.fotoFrenteId} alt={nomeDaPeca(p)} />
        </a>
      ))}
    </div>
  );
}
