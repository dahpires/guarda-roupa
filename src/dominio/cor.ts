import { CORES } from './opcoes';
import type { Cor } from './tipos';

export type Alcance = 'exata' | 'parecida' | 'ampla';

export const ALCANCES: { id: Alcance; nome: string }[] = [
  { id: 'exata', nome: 'Exata' },
  { id: 'parecida', nome: 'Parecida' },
  { id: 'ampla', nome: 'Ampla' },
];

/** Colunas "Parecida inclui" e "Ampla também inclui" da seção 6.1. */
export const VIZINHAS: Record<Cor, [parecidas: Cor[], amplas: Cor[]]> = {
  preto: [['cinza'], ['marinho']],
  branco: [['bege'], ['cinza']],
  cinza: [['preto'], ['branco']],
  bege: [['branco', 'marrom'], ['amarelo']],
  marrom: [['bege'], ['verde-militar', 'vinho', 'laranja']],
  marinho: [['azul'], ['preto', 'azul-claro', 'roxo']],
  azul: [['marinho', 'azul-claro'], ['roxo']],
  'azul-claro': [['azul'], ['marinho']],
  verde: [['verde-militar'], ['amarelo']],
  'verde-militar': [['verde'], ['marrom', 'bege']],
  amarelo: [['laranja'], ['bege']],
  laranja: [['amarelo', 'vermelho'], ['marrom']],
  vermelho: [['vinho', 'laranja'], ['rosa']],
  vinho: [['vermelho'], ['marrom', 'roxo', 'rosa']],
  rosa: [['roxo'], ['vermelho', 'vinho']],
  roxo: [['rosa'], ['marinho', 'vinho']],
};

export function coresDoAlcance(cor: Cor, alcance: Alcance): Cor[] {
  const [parecidas, amplas] = VIZINHAS[cor];
  if (alcance === 'exata') return [cor];
  return alcance === 'parecida' ? [cor, ...parecidas] : [cor, ...parecidas, ...amplas];
}

export type Oklab = [L: number, a: number, b: number];

const linear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const gama = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

export function rgbParaOklab(r: number, g: number, b: number): Oklab {
  const [R, G, B] = [linear(r / 255), linear(g / 255), linear(b / 255)];
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function oklabParaHex([L, a, b]: Oklab): string {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  return `#${rgb
    .map((v) => Math.round(Math.min(1, Math.max(0, gama(v))) * 255).toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()}`;
}

export function hexParaOklab(hex: string): Oklab {
  const n = parseInt(hex.slice(1), 16);
  return rgbParaOklab(n >> 16, (n >> 8) & 255, n & 255);
}

export const distancia = (x: Oklab, y: Oklab) => Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);

const PALETA = CORES.map((c) => ({ id: c.id, lab: hexParaOklab(c.hex) }));
const NEUTRAS_SEM_CROMA: Cor[] = ['preto', 'cinza', 'branco'];

/** Passo 4 da seção 6.3. */
export function corMaisProxima(hex: string): Cor {
  const lab = hexParaOklab(hex);
  const candidatas =
    Math.hypot(lab[1], lab[2]) < 0.03 ? PALETA.filter((c) => NEUTRAS_SEM_CROMA.includes(c.id)) : PALETA;
  return candidatas.reduce((a, b) => (distancia(b.lab, lab) < distancia(a.lab, lab) ? b : a)).id;
}

export const LADO_ANALISE = 100;

export interface CorDaFoto {
  corHex: string;
  cor: Cor;
}

const mediana = (v: number[]) => v.sort((a, b) => a - b)[Math.floor(v.length / 2)]!;

const media = (v: Oklab[]) =>
  v.reduce<Oklab>((s, p) => [s[0] + p[0] / v.length, s[1] + p[1] / v.length, s[2] + p[2] / v.length], [0, 0, 0]);

/** K-means com 3 grupos e início fixo (pela luminosidade); devolve o centro do maior. */
function centroDoMaiorGrupo(pontos: Oklab[]): Oklab {
  const porLuz = [...pontos].sort((a, b) => a[0] - b[0]);
  let centros = [1, 3, 5].map((i) => porLuz[Math.floor((porLuz.length * i) / 6)]!);
  let grupos: Oklab[][] = [];
  for (let volta = 0; volta < 20; volta++) {
    grupos = centros.map(() => []);
    for (const p of pontos) {
      const d = centros.map((c) => distancia(p, c));
      grupos[d.indexOf(Math.min(...d))]!.push(p);
    }
    const novos = grupos.map((g, i) => (g.length ? media(g) : centros[i]!));
    const parou = novos.every((c, i) => distancia(c, centros[i]!) < 1e-4);
    centros = novos;
    if (parou) break;
  }
  const maior = grupos.reduce((a, b) => (b.length > a.length ? b : a));
  return media(maior);
}

/** Cor da peça sem IA (seção 6.3). Recebe os pixels RGBA de uma cópia pequena da foto. */
export function analisarCor(dados: Uint8ClampedArray, largura: number, altura: number): CorDaFoto {
  const pixels: Oklab[] = [];
  const borda: Oklab[] = [];
  const centro: Oklab[] = [];
  for (let y = 0; y < altura; y++) {
    for (let x = 0; x < largura; x++) {
      const i = (y * largura + x) * 4;
      const p = rgbParaOklab(dados[i]!, dados[i + 1]!, dados[i + 2]!);
      pixels.push(p);
      if (x === 0 || y === 0 || x === largura - 1 || y === altura - 1) borda.push(p);
      // "50% centrais": a metade do meio em cada direção.
      if (x >= largura / 4 && x < (3 * largura) / 4 && y >= altura / 4 && y < (3 * altura) / 4) centro.push(p);
    }
  }
  const fundo = [0, 1, 2].map((c) => mediana(borda.map((p) => p[c]!))) as Oklab;
  const frente = pixels.filter((p) => distancia(p, fundo) >= 0.08);
  const usados = frente.length >= pixels.length * 0.1 ? frente : centro.length ? centro : pixels;
  const corHex = oklabParaHex(centroDoMaiorGrupo(usados));
  return { corHex, cor: corMaisProxima(corHex) };
}
