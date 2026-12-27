import { describe, expect, it } from 'vitest';
import { filtrar, semFiltros } from './filtro';
import { novoRascunho } from './peca';
import type { Peca } from './tipos';

const peca = (id: string, extra: Partial<Peca>): Peca => ({ ...novoRascunho(id, 'f', '2026-01-01'), status: 'ativa', ...extra });
const pecas = [
  peca('a', { categoria: 'calca', corPrincipal: 'azul', formalidade: 2, climas: ['frio'], marca: 'Água' }),
  peca('b', { categoria: 'tenis', corPrincipal: 'branco', coresSecundarias: ['azul'], estampa: 'listrada' }),
  peca('c', { categoria: 'camisa', corPrincipal: 'preto', notas: 'presente da avó' }),
  peca('d', { status: 'arquivada', categoria: 'camisa', corPrincipal: 'preto' }),
  peca('e', { status: 'rascunho' }),
];
const ids = (f: Partial<typeof semFiltros>) => filtrar(pecas, { ...semFiltros, ...f }).map((p) => p.id);

describe('filtrar', () => {
  it('mostra só as ativas, sem filtros', () => expect(ids({})).toEqual(['a', 'b', 'c']));
  it('mostra as arquivadas quando pedido', () => expect(ids({ arquivadas: true })).toEqual(['d']));
  it('filtra por categoria', () => expect(ids({ categoria: 'tenis' })).toEqual(['b']));
  it('filtra por cor principal ou secundária', () => expect(ids({ cor: 'azul' })).toEqual(['a', 'b']));
  it('filtra por estampa, clima, formalidade e marca', () => {
    expect(ids({ estampa: 'listrada' })).toEqual(['b']);
    expect(ids({ clima: 'quente' })).toEqual(['b', 'c']);
    expect(ids({ formalidade: 2 })).toEqual(['a']);
    expect(ids({ marca: 'Água' })).toEqual(['a']);
  });
  it('busca sem diferenciar acentos nem maiúsculas', () => {
    expect(ids({ busca: 'agua' })).toEqual(['a']);
    expect(ids({ busca: 'AVO' })).toEqual(['c']);
    expect(ids({ busca: 'calca' })).toEqual(['a']);
    expect(ids({ busca: 'tênis' })).toEqual(['b']);
    expect(ids({ busca: 'botao' })).toEqual(['c']);
  });
});

describe('filtro por cor (seção 6.2)', () => {
  const cores = [
    peca('secundaria', { corPrincipal: 'branco', coresSecundarias: ['azul'], corHex: '#FFFFFF' }),
    peca('marinho', { corPrincipal: 'marinho', corHex: '#1F2A44' }),
    peca('semTom', { corPrincipal: 'azul' }),
    peca('longe', { corPrincipal: 'azul', corHex: '#2255AA' }),
    peca('perto', { corPrincipal: 'azul', corHex: '#3B6BA6' }),
    peca('claro', { corPrincipal: 'azul-claro', corHex: '#A9C8E8' }),
    peca('roxo', { corPrincipal: 'roxo' }),
  ];
  const ids = (alcance: 'exata' | 'parecida' | 'ampla') =>
    filtrar(cores, { ...semFiltros, cor: 'azul', alcance }).map((p) => p.id);

  it('ordena por principal igual, principal no conjunto e só secundária', () => {
    expect(ids('parecida')).toEqual(['perto', 'longe', 'semTom', 'marinho', 'claro', 'secundaria']);
  });
  it('respeita o alcance', () => {
    expect(ids('exata')).toEqual(['perto', 'longe', 'semTom', 'secundaria']);
    expect(ids('ampla')).toContain('roxo');
  });
  it('usa Parecida como padrão', () => expect(semFiltros.alcance).toBe('parecida'));
});
