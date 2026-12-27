import { VIZINHAS } from './cor';
import { CORES, nomeDe } from './opcoes';
import type { Categoria, Clima, Cor, ParPreferido, Peca } from './tipos';

export const SLOTS = ['cima', 'casaco', 'baixo', 'tenis'] as const;
export type Slot = (typeof SLOTS)[number];

export const CATEGORIAS_DO_SLOT: Record<Slot, Categoria[]> = {
  cima: ['camiseta', 'camisa'],
  casaco: ['casaco'],
  baixo: ['calca', 'bermuda'],
  tenis: ['tenis'],
};

export interface Combo {
  cima: Peca;
  casaco?: Peca;
  baixo: Peca;
  tenis: Peca;
}

export interface Sugestao {
  combo: Combo;
  nota: number;
  ousada: boolean;
}

export interface Opcoes {
  clima: Clima | undefined; // sem clima = "qualquer"
  travadas: Partial<Record<Slot, Peca>>;
  querCasaco: boolean;
  pares: ParPreferido[];
}

export const NOTA_MINIMA = 65;

/** Os ids de um par ficam sempre em ordem alfabética. */
export const parDe = (a: string, b: string) => (a < b ? { aId: a, bId: b } : { aId: b, bId: a });
const chaveDoPar = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
const chaves = (pares: ParPreferido[], valor: ParPreferido['valor']) =>
  new Set(pares.filter((p) => p.valor === valor).map((p) => chaveDoPar(p.aId, p.bId)));

export const pecasDe = (c: Combo) => (c.casaco ? [c.cima, c.casaco, c.baixo, c.tenis] : [c.cima, c.baixo, c.tenis]);
export const chaveDoCombo = (c: Combo) => pecasDe(c).map((p) => p.id).join('+');

function todosOsPares(c: Combo): [Peca, Peca][] {
  const p = pecasDe(c);
  return p.flatMap((a, i) => p.slice(i + 1).map((b): [Peca, Peca] => [a, b]));
}

const NEUTRAS: Cor[] = ['preto', 'branco', 'cinza', 'bege', 'marrom', 'marinho'];
const CONFLITOS: Partial<Record<Cor, Cor[]>> = {
  vermelho: ['rosa', 'verde', 'laranja', 'vinho'],
  laranja: ['rosa', 'roxo', 'vinho'],
  verde: ['roxo'],
  amarelo: ['rosa'],
};

/** Tabela da seção 7.2: vale a primeira regra que servir. */
export function valorDoPar(a: Cor, b: Cor): number {
  const par = (x: Cor, y: Cor) => (a === x && b === y) || (a === y && b === x);
  const [na, nb] = [NEUTRAS.includes(a), NEUTRAS.includes(b)];
  if (CONFLITOS[a]?.includes(b) || CONFLITOS[b]?.includes(a)) return 0.2;
  if (par('preto', 'marrom')) return 0.6;
  if (par('preto', 'marinho')) return 0.7;
  if (a === b) return na ? 0.8 : 0.6;
  if (na && nb) return 1;
  if (na || nb) return 0.9;
  return VIZINHAS[a][0].includes(b) || VIZINHAS[b][0].includes(a) ? 0.7 : 0.5;
}

const cor = (p: Peca): Cor => p.corPrincipal!; // peças ativas sempre têm cor

function paresComPeso(c: Combo): [Peca, Peca, number][] {
  if (!c.casaco) {
    return [[c.cima, c.baixo, 0.5], [c.tenis, c.baixo, 0.25], [c.tenis, c.cima, 0.25]];
  }
  return [
    [c.cima, c.baixo, 0.3], [c.tenis, c.baixo, 0.1], [c.tenis, c.cima, 0.1],
    [c.casaco, c.cima, 0.25], [c.casaco, c.baixo, 0.25],
  ];
}

const POR_FORMALIDADE = [1, 0.85, 0.5, 0.2, 0];
const diferencaDeFormalidade = (p: Peca[]) =>
  Math.max(...p.map((x) => x.formalidade)) - Math.min(...p.map((x) => x.formalidade));
const naoLisas = (p: Peca[]) => p.filter((x) => x.estampa !== 'lisa').length;

function notaDoClima(p: Peca[], clima: Clima | undefined): number {
  if (clima) return p.filter((x) => x.climas.includes(clima)).length / p.length;
  return (['quente', 'ameno', 'frio'] as const).some((c) => p.every((x) => x.climas.includes(c))) ? 1 : 0.3;
}

export function pontuar(c: Combo, clima: Clima | undefined, gostei: Set<string> = new Set()): number {
  const pecas = pecasDe(c);
  let media = 0;
  let pior = 1;
  for (const [a, b, peso] of paresComPeso(c)) {
    const valor = valorDoPar(cor(a), cor(b));
    media += valor * peso;
    pior = Math.min(pior, valor);
  }
  const marcados = gostei.size ? todosOsPares(c).filter(([a, b]) => gostei.has(chaveDoPar(a.id, b.id))).length : 0;
  const nota =
    50 * ((media + pior) / 2) +
    20 * POR_FORMALIDADE[diferencaDeFormalidade(pecas)]! +
    15 * [0.9, 1, 0.4, 0.1][Math.min(naoLisas(pecas), 3)]! +
    15 * notaDoClima(pecas, clima) +
    Math.min(10, marcados * 5);
  // O epsilon evita que 87,5 vire 87 por erro de ponto flutuante.
  return Math.round(Math.min(100, Math.max(0, nota)) + 1e-9);
}

const temBloqueio = (c: Combo, bloqueados: Set<string>) =>
  bloqueados.size > 0 && todosOsPares(c).some(([a, b]) => bloqueados.has(chaveDoPar(a.id, b.id)));

const porId = (a: Peca, b: Peca) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

function doSlot(pecas: Peca[], slot: Slot) {
  return pecas
    .filter((p) => p.status === 'ativa' && CATEGORIAS_DO_SLOT[slot].includes(p.categoria!))
    .sort(porId);
}

/** Peça travada vence o clima; frio exige casaco; quente não usa; nos demais, só se pedido. */
export function usaCasaco({ clima, travadas, querCasaco }: Opcoes): boolean {
  if (travadas.casaco) return true;
  return clima === 'frio' || (clima !== 'quente' && querCasaco);
}

const NOMES_DOS_SLOTS = { cima: 'uma camiseta ou camisa', baixo: 'uma calça ou bermuda', tenis: 'um tênis' } as const;

const emFrase = (itens: string[]) =>
  itens.length > 1 ? `${itens.slice(0, -1).join(', ')} e ${itens.at(-1)}` : itens.join('');

/** Looks ordenados pela nota, ou a explicação de por que não há nenhum. */
export function sugerir(pecas: Peca[], opcoes: Opcoes): { looks: Sugestao[]; falta?: string } {
  const { clima, travadas, pares } = opcoes;
  const lista = (s: Slot) => (travadas[s] ? [travadas[s]] : doSlot(pecas, s));
  const [cimas, baixos, tenis] = [lista('cima'), lista('baixo'), lista('tenis')];
  const faltam = (['cima', 'baixo', 'tenis'] as const)
    .filter((s) => !lista(s).length)
    .map((s) => NOMES_DOS_SLOTS[s]);
  if (faltam.length) return { looks: [], falta: `Para montar um look, cadastre ${emFrase(faltam)}.` };

  // No frio sem nenhum casaco ativo, o look sai sem casaco.
  const casacos: (Peca | undefined)[] = usaCasaco(opcoes) ? lista('casaco') : [];
  if (!casacos.length) casacos.push(undefined);

  const gostei = chaves(pares, 'gostei');
  const bloqueados = chaves(pares, 'bloqueado');
  const todos: Sugestao[] = [];
  for (const cima of cimas) {
    for (const casaco of casacos) {
      for (const baixo of baixos) {
        for (const t of tenis) {
          const combo: Combo = casaco ? { cima, casaco, baixo, tenis: t } : { cima, baixo, tenis: t };
          if (temBloqueio(combo, bloqueados)) continue;
          const nota = pontuar(combo, clima, gostei);
          todos.push({ combo, nota, ousada: nota < NOTA_MINIMA });
        }
      }
    }
  }
  if (!todos.length) {
    return { looks: [], falta: 'Todas as combinações têm um par bloqueado. Destrave uma peça ou desbloqueie pares em Ajustes.' };
  }
  // A geração já segue a ordem dos ids, e a ordenação é estável: isso desempata.
  todos.sort((a, b) => b.nota - a.nota);
  const bons = todos.filter((l) => !l.ousada);
  const looks = bons.length >= 3 ? bons : todos.slice(0, 3);
  return { looks: travadas.cima && travadas.baixo ? looks : variar(looks) };
}

/** Nas 10 primeiras, no máximo 2 com o mesmo par cima + baixo; o resto vai depois. */
function variar(looks: Sugestao[]): Sugestao[] {
  const primeiros: Sugestao[] = [];
  const depois: Sugestao[] = [];
  const usos = new Map<string, number>();
  for (const l of looks) {
    const chave = `${l.combo.cima.id}|${l.combo.baixo.id}`;
    const n = usos.get(chave) ?? 0;
    if (primeiros.length < 10 && n < 2) {
      primeiros.push(l);
      usos.set(chave, n + 1);
    } else depois.push(l);
  }
  return [...primeiros, ...depois];
}

/** Peças que podem ocupar o espaço, da melhor para a pior nota do look resultante. */
export function alternativas(slot: Slot, atual: Combo, pecas: Peca[], { clima, pares }: Opcoes): Peca[] {
  const gostei = chaves(pares, 'gostei');
  const bloqueados = chaves(pares, 'bloqueado');
  return doSlot(pecas, slot)
    .map((p) => ({ p, combo: { ...atual, [slot]: p } as Combo }))
    .filter(({ combo }) => !temBloqueio(combo, bloqueados))
    .map(({ p, combo }) => ({ p, nota: pontuar(combo, clima, gostei) }))
    .sort((a, b) => b.nota - a.nota)
    .map(({ p }) => p);
}

/** Entre as ainda não vistas, a que troca mais peças. `vistas` é atualizado. */
export function proximaSugestao(looks: Sugestao[], atual: Combo, vistas: Set<string>): Combo | undefined {
  vistas.add(chaveDoCombo(atual));
  let restantes = looks.filter((l) => !vistas.has(chaveDoCombo(l.combo)));
  if (!restantes.length) {
    vistas.clear();
    vistas.add(chaveDoCombo(atual));
    restantes = looks.filter((l) => !vistas.has(chaveDoCombo(l.combo)));
  }
  const trocas = (c: Combo) => SLOTS.filter((s) => c[s]?.id !== atual[s]?.id).length;
  return restantes.reduce<Sugestao | undefined>(
    (melhor, l) => (!melhor || trocas(l.combo) > trocas(melhor.combo) ? l : melhor),
    undefined,
  )?.combo;
}

export function motivo(c: Combo, clima: Clima | undefined): string {
  const nome = (p: Peca) => nomeDe(CORES, cor(p))!.toLowerCase();
  const pecas = pecasDe(c);
  const piorPar = paresComPeso(c)
    .map(([a, b]) => ({ a, b, v: valorDoPar(cor(a), cor(b)) }))
    .reduce((x, y) => (y.v < x.v ? y : x));
  const { a, b, v } = piorPar.v <= 0.6 ? piorPar : { a: c.cima, b: c.baixo, v: valorDoPar(cor(c.cima), cor(c.baixo)) };
  const cores =
    v === 0.2 ? `${nome(a)} e ${nome(b)} brigam`
    : cor(a) === cor(b) ? `${nome(a)} com ${nome(b)}`
    : v <= 0.6 ? `${nome(a)} com ${nome(b)} pede atenção`
    : `${nome(a)} combina com ${nome(b)}`;
  const dif = diferencaDeFormalidade(pecas);
  const partes = [
    cores,
    dif <= 1 ? 'formalidade próxima' : dif === 2 ? 'formalidade um pouco diferente' : 'formalidade bem diferente',
    naoLisas(pecas) >= 2 && 'muitas estampas juntas',
    notaDoClima(pecas, clima) < 1 && (clima ? `nem tudo serve para clima ${clima}` : 'sem clima em comum'),
  ];
  const frase = partes.filter(Boolean).join('; ');
  return frase[0]!.toUpperCase() + frase.slice(1);
}
