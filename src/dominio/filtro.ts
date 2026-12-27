import { coresDoAlcance, distancia, hexParaOklab, type Alcance } from './cor';
import { CATEGORIAS, hexDaCor, nomeDe } from './opcoes';
import type { Categoria, Clima, Cor, Estampa, Peca } from './tipos';

export interface Filtros {
  categoria?: Categoria;
  cor?: Cor;
  alcance: Alcance;
  estampa?: Estampa;
  clima?: Clima;
  formalidade?: Peca['formalidade'];
  marca?: string;
  arquivadas: boolean;
  busca: string;
}

export const semFiltros: Filtros = { alcance: 'parecida', arquivadas: false, busca: '' };

/** O alcance sozinho não filtra nada, por isso não conta. */
export const temFiltro = ({ alcance: _, ...f }: Filtros) =>
  Object.values(f).some((v) => v !== undefined && v !== false && v !== '');

const normalizar = (texto: string) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Rascunhos nunca aparecem: eles têm o próprio fluxo de "completar". */
export function filtrar(pecas: Peca[], f: Filtros): Peca[] {
  const busca = normalizar(f.busca.trim());
  const cores = f.cor ? coresDoAlcance(f.cor, f.alcance) : [];
  const achadas = pecas.filter(
    (p) =>
      p.status === (f.arquivadas ? 'arquivada' : 'ativa') &&
      (!f.categoria || p.categoria === f.categoria) &&
      (!f.cor || [p.corPrincipal, ...p.coresSecundarias].some((c) => c && cores.includes(c))) &&
      (!f.estampa || p.estampa === f.estampa) &&
      (!f.clima || p.climas.includes(f.clima)) &&
      (!f.formalidade || p.formalidade === f.formalidade) &&
      (!f.marca || p.marca?.trim() === f.marca) &&
      (!busca ||
        normalizar([p.marca, p.notas, nomeDe(CATEGORIAS, p.categoria)].join('\n')).includes(busca)),
  );
  return f.cor ? ordenarPorCor(achadas, f.cor, cores) : achadas;
}

/** Principal igual, principal no conjunto, só secundária; empates pelo tom real. */
function ordenarPorCor(pecas: Peca[], cor: Cor, cores: Cor[]): Peca[] {
  const alvo = hexParaOklab(hexDaCor(cor));
  const chave = (p: Peca) => ({
    p,
    grupo: p.corPrincipal === cor ? 0 : p.corPrincipal && cores.includes(p.corPrincipal) ? 1 : 2,
    longe: p.corHex ? distancia(hexParaOklab(p.corHex), alvo) : Number.MAX_VALUE,
  });
  // A ordenação é estável: no empate, continua a ordem de entrada.
  return pecas.map(chave).sort((a, b) => a.grupo - b.grupo || a.longe - b.longe).map((c) => c.p);
}
