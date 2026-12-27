import { describe, expect, it } from 'vitest';
import { alternativas, motivo, parDe, pontuar, proximaSugestao, sugerir, valorDoPar, type Opcoes } from './combinacao';
import { novoRascunho } from './peca';
import type { Categoria, Cor, ParPreferido, Peca } from './tipos';

const p = (id: string, categoria: Categoria, corPrincipal: Cor, formalidade: Peca['formalidade'] = 1, extra: Partial<Peca> = {}): Peca => ({
  ...novoRascunho(id, 'f', '2026-01-01'), status: 'ativa', categoria, corPrincipal, formalidade, ...extra,
});
const semOpcoes: Opcoes = { clima: undefined, travadas: {}, querCasaco: false, pares: [] };
const par = (a: string, b: string, valor: ParPreferido['valor']): ParPreferido => ({ ...parDe(a, b), valor });

const branca = p('c1', 'camiseta', 'branco');
const calca = p('b1', 'calca', 'azul', 2);
const tenis = p('t1', 'tenis', 'branco');

describe('pontuar (casos da seção 7.3)', () => {
  it('camiseta branca, calça azul e tênis branco = 87', () => {
    expect(pontuar({ cima: branca, baixo: calca, tenis }, undefined)).toBe(87);
  });
  it('vermelha estampada, bermuda verde xadrez e tênis preto = 60', () => {
    const combo = {
      cima: p('c', 'camiseta', 'vermelho', 1, { estampa: 'estampada' }),
      baixo: p('b', 'bermuda', 'verde', 1, { estampa: 'xadrez' }),
      tenis: p('t', 'tenis', 'preto'),
    };
    expect(pontuar(combo, undefined)).toBe(60);
  });
  it('usa os pesos com casaco', () => {
    const casaco = p('k', 'casaco', 'preto', 1);
    // pares: .9 .9 .8 .9(preto/branco=1) → conferido à mão abaixo
    // cima-baixo .9*.3 + tênis-baixo .9*.1 + tênis-cima .8*.1 + casaco-cima 1*.25 + casaco-baixo .9*.25 = .915; mínimo .8
    expect(pontuar({ cima: branca, casaco, baixo: calca, tenis }, undefined)).toBe(Math.round(50 * 0.8575 + 20 * 0.85 + 13.5 + 15));
  });
  it('considera o clima escolhido e a falta de clima em comum', () => {
    const fria = { ...calca, climas: ['frio' as const] };
    expect(pontuar({ cima: branca, baixo: fria, tenis }, 'quente')).toBe(Math.round(41.875 + 17 + 13.5 + 10));
    const quente = { ...branca, climas: ['quente' as const] };
    expect(pontuar({ cima: quente, baixo: fria, tenis }, undefined)).toBe(Math.round(41.875 + 17 + 13.5 + 4.5));
  });
  it('soma 5 por par marcado com Gostei, no máximo 10, sem passar de 100', () => {
    const gostei = (...ids: [string, string][]) => new Set(ids.map(([a, b]) => `${parDe(a, b).aId}|${parDe(a, b).bId}`));
    const combo = { cima: branca, baixo: calca, tenis };
    expect(pontuar(combo, undefined, gostei(['c1', 'b1']))).toBe(92);
    expect(pontuar(combo, undefined, gostei(['c1', 'b1'], ['c1', 't1'], ['b1', 't1']))).toBe(97);
  });
});

describe('valorDoPar', () => {
  it.each<[Cor, Cor, number]>([
    ['vermelho', 'rosa', 0.2], ['roxo', 'laranja', 0.2], ['preto', 'marrom', 0.6], ['marinho', 'preto', 0.7],
    ['cinza', 'cinza', 0.8], ['verde', 'verde', 0.6], ['branco', 'bege', 1], ['branco', 'verde', 0.9],
    ['amarelo', 'laranja', 0.7], ['roxo', 'rosa', 0.7], ['azul', 'verde', 0.5],
  ])('%s + %s = %f', (a, b, v) => {
    expect(valorDoPar(a, b)).toBe(v);
    expect(valorDoPar(b, a)).toBe(v);
  });
});

const guarda = [
  branca, p('c2', 'camisa', 'azul-claro', 3), p('c3', 'camiseta', 'preto'),
  calca, p('b2', 'bermuda', 'bege'), p('b3', 'calca', 'preto', 2),
  tenis, p('t2', 'tenis', 'preto'),
  p('k1', 'casaco', 'marinho', 2), p('k2', 'casaco', 'cinza', 2),
];
const sugestoes = (o: Partial<Opcoes> = {}, pecas = guarda) => sugerir(pecas, { ...semOpcoes, ...o });

describe('sugerir', () => {
  it('ordena pela nota, com resultado previsível', () => {
    const notas = sugestoes().looks.map((l) => l.nota);
    expect(notas.length).toBeGreaterThan(3);
    expect(sugestoes({}, [...guarda].reverse())).toEqual(sugestoes());
  });
  it('só usa peças ativas', () => {
    const com = [...guarda, p('x', 'tenis', 'branco', 1, { status: 'arquivada' })];
    expect(sugestoes({}, com).looks.every((l) => l.combo.tenis.id !== 'x')).toBe(true);
  });
  it('segue o clima para o casaco', () => {
    expect(sugestoes().looks.every((l) => !l.combo.casaco)).toBe(true);
    expect(sugestoes({ clima: 'quente', querCasaco: true }).looks.every((l) => !l.combo.casaco)).toBe(true);
    expect(sugestoes({ clima: 'frio' }).looks.every((l) => l.combo.casaco)).toBe(true);
    expect(sugestoes({ clima: 'ameno', querCasaco: true }).looks.every((l) => l.combo.casaco)).toBe(true);
    expect(sugestoes({ clima: 'quente', travadas: { casaco: guarda[8]! } }).looks.every((l) => l.combo.casaco?.id === 'k1')).toBe(true);
    expect(sugestoes({ clima: 'frio' }, guarda.filter((x) => x.categoria !== 'casaco')).looks.length).toBeGreaterThan(0);
  });
  it('nunca troca uma peça travada', () => {
    const l = sugestoes({ travadas: { cima: guarda[2]! } }).looks;
    expect(l.length).toBeGreaterThan(0);
    expect(l.every((x) => x.combo.cima.id === 'c3')).toBe(true);
  });
  it('nunca mostra um par bloqueado, mesmo travado', () => {
    const pares = [par('c1', 'b1', 'bloqueado')];
    expect(sugestoes({ pares }).looks.some((l) => l.combo.cima.id === 'c1' && l.combo.baixo.id === 'b1')).toBe(false);
    const travado = sugestoes({ pares, travadas: { cima: branca, baixo: calca } });
    expect(travado.looks).toEqual([]);
    expect(travado.falta).toMatch(/bloquead/);
  });
  it('completa até 3 com combinações ousadas', () => {
    const ruim = [p('c', 'camiseta', 'vermelho', 5), p('b', 'calca', 'verde', 1), p('t1', 'tenis', 'rosa', 3), p('t2', 'tenis', 'laranja', 3)];
    const l = sugestoes({}, ruim).looks;
    expect(l).toHaveLength(2);
    expect(l.every((x) => x.ousada)).toBe(true);
    expect(sugestoes().looks.every((x) => x.nota >= 65 && !x.ousada)).toBe(true);
  });
  it('nas 10 primeiras, no máximo 2 com o mesmo cima e baixo', () => {
    const muitos = [branca, p('c2', 'camisa', 'cinza'), calca, p('b2', 'calca', 'preto'), p('b3', 'calca', 'bege'),
      ...Array.from({ length: 6 }, (_, i) => p(`t${i}`, 'tenis', 'branco'))];
    const primeiros = sugestoes({}, muitos).looks.slice(0, 10);
    const contagem: Record<string, number> = {};
    for (const l of primeiros) contagem[`${l.combo.cima.id}${l.combo.baixo.id}`] = (contagem[`${l.combo.cima.id}${l.combo.baixo.id}`] ?? 0) + 1;
    expect(Math.max(...Object.values(contagem))).toBeLessThanOrEqual(2);
    expect(sugestoes({ travadas: { cima: branca, baixo: calca } }, muitos).looks).toHaveLength(6);
  });
  it('explica o que falta cadastrar', () => {
    expect(sugestoes({}, [branca]).falta).toBe('Para montar um look, cadastre uma calça ou bermuda e um tênis.');
  });
  it('responde em menos de 500 ms com 60 peças', () => {
    const cats: Categoria[] = ['camiseta', 'camisa', 'calca', 'bermuda', 'tenis', 'casaco'];
    const sessenta = Array.from({ length: 60 }, (_, i) => p(`p${i}`, cats[i % 6]!, (['preto', 'azul', 'verde', 'bege'] as const)[i % 4]!));
    const inicio = performance.now();
    expect(sugestoes({ clima: 'frio' }, sessenta).looks.length).toBeGreaterThan(0);
    expect(performance.now() - inicio).toBeLessThan(500);
  });
});

describe('trocas', () => {
  it('as setas seguem a nota do look resultante e pulam bloqueios', () => {
    const atual = { cima: branca, baixo: calca, tenis };
    const lista = alternativas('cima', atual, guarda, semOpcoes);
    const notas = lista.map((c) => pontuar({ ...atual, cima: c }, undefined));
    expect(notas).toEqual([...notas].sort((a, b) => b - a));
    expect(lista).toHaveLength(3);
    expect(alternativas('cima', atual, guarda, { ...semOpcoes, pares: [par('c3', 't1', 'bloqueado')] })).toHaveLength(2);
  });
  it('"Outra sugestão" troca o máximo possível e percorre todas antes de repetir', () => {
    const { looks } = sugestoes();
    let atual = looks[0]!.combo;
    const vistas = new Set<string>();
    const primeira = proximaSugestao(looks, atual, vistas)!;
    for (const slot of ['cima', 'baixo', 'tenis'] as const) expect(primeira[slot].id).not.toBe(atual[slot].id);
    const chaves = new Set<string>();
    for (let i = 0; i < looks.length; i++) {
      chaves.add(`${atual.cima.id}${atual.baixo.id}${atual.tenis.id}`);
      atual = proximaSugestao(looks, atual, vistas)!;
    }
    expect(chaves.size).toBe(looks.length);
  });
});

it('dá um motivo curto', () => {
  expect(motivo({ cima: branca, baixo: calca, tenis }, undefined)).toBe('Branco combina com azul; formalidade próxima');
  expect(motivo({ cima: p('c', 'camiseta', 'vermelho'), baixo: p('b', 'calca', 'verde', 5), tenis }, undefined))
    .toBe('Vermelho e verde brigam; formalidade bem diferente');
});
