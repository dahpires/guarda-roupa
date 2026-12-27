import { CATEGORIAS, nomeDe } from './opcoes';
import type { Categoria, Clima, Cor, Estampa, Peca } from './tipos';

export interface Filtros {
  categoria?: Categoria;
  cor?: Cor;
  estampa?: Estampa;
  clima?: Clima;
  formalidade?: Peca['formalidade'];
  marca?: string;
  arquivadas: boolean;
  busca: string;
}

export const semFiltros: Filtros = { arquivadas: false, busca: '' };

export const temFiltro = (f: Filtros) =>
  Object.values(f).some((v) => v !== undefined && v !== false && v !== '');

const normalizar = (texto: string) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Rascunhos nunca aparecem: eles têm o próprio fluxo de "completar". */
export function filtrar(pecas: Peca[], f: Filtros): Peca[] {
  const busca = normalizar(f.busca.trim());
  return pecas.filter(
    (p) =>
      p.status === (f.arquivadas ? 'arquivada' : 'ativa') &&
      (!f.categoria || p.categoria === f.categoria) &&
      // A etapa 1C amplia a cor para "Parecida" e "Ampla" (seção 6.2).
      (!f.cor || p.corPrincipal === f.cor || p.coresSecundarias.includes(f.cor)) &&
      (!f.estampa || p.estampa === f.estampa) &&
      (!f.clima || p.climas.includes(f.clima)) &&
      (!f.formalidade || p.formalidade === f.formalidade) &&
      (!f.marca || p.marca?.trim() === f.marca) &&
      (!busca ||
        normalizar([p.marca, p.notas, nomeDe(CATEGORIAS, p.categoria)].join('\n')).includes(busca)),
  );
}
