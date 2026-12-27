import { CATEGORIAS, CLIMAS, CORES, ESTAMPAS, FORMALIDADES, MANGAS, TEM_MANGA } from './opcoes';
import { aplicarCategoria, definirCorPrincipal } from './peca';
import type { Peca } from './tipos';

export type Sugestao = Partial<
  Pick<Peca, 'categoria' | 'corPrincipal' | 'corHex' | 'coresSecundarias' | 'estampa' | 'formalidade' | 'climas' | 'manga' | 'marca'>
>;

/** Confere campo a campo: o que estiver fora das listas é ignorado, sem descartar o resto. */
export function validarSugestao(bruto: unknown): Sugestao {
  if (typeof bruto !== 'object' || bruto === null) return {};
  const r = bruto as Record<string, unknown>;
  const s: Record<string, unknown> = {};
  const um = (campo: string, opcoes: { id: unknown }[]) => {
    if (opcoes.some((o) => o.id === r[campo])) s[campo] = r[campo];
  };
  const varios = (campo: string, opcoes: { id: unknown }[]) => {
    const v = r[campo];
    if (!Array.isArray(v)) return;
    const validos = [...new Set(v)].filter((i) => opcoes.some((o) => o.id === i));
    if (validos.length) s[campo] = validos;
  };
  um('categoria', CATEGORIAS);
  um('corPrincipal', CORES);
  um('estampa', ESTAMPAS);
  um('formalidade', FORMALIDADES);
  um('manga', MANGAS);
  varios('coresSecundarias', CORES);
  varios('climas', CLIMAS);
  if (typeof r.corHex === 'string' && /^#[0-9a-f]{6}$/i.test(r.corHex)) s.corHex = r.corHex.toUpperCase();
  if (typeof r.marca === 'string' && r.marca.trim()) s.marca = r.marca.trim().slice(0, 60);
  return s as Sugestao;
}

/** A IA só preenche o que não foi editado à mão. */
export function aplicarSugestao(peca: Peca, s: Sugestao): Peca {
  const livre = (campo: keyof Peca) => !peca.camposEditados.includes(campo);
  let nova: Peca = { ...peca };
  if (s.categoria && livre('categoria')) nova = aplicarCategoria(nova, s.categoria);
  if (s.corPrincipal && livre('corPrincipal')) nova = definirCorPrincipal(nova, s.corPrincipal);
  // O tom só vale se descreve a cor que ficou na peça.
  if (s.corHex && s.corPrincipal === nova.corPrincipal) nova.corHex = s.corHex;
  if (s.coresSecundarias && livre('coresSecundarias')) {
    nova.coresSecundarias = s.coresSecundarias.filter((c) => c !== nova.corPrincipal).slice(0, 3);
  }
  if (s.estampa && livre('estampa')) nova.estampa = s.estampa;
  if (s.formalidade && livre('formalidade')) nova.formalidade = s.formalidade;
  if (s.climas?.length && livre('climas')) nova.climas = s.climas;
  if (s.manga && livre('manga') && nova.categoria && TEM_MANGA.includes(nova.categoria)) nova.manga = s.manga;
  if (s.marca && livre('marca')) nova.marca = s.marca;
  return nova;
}

/** Conferidos na documentação oficial em 2026-12-27; em ordem de preferência. */
const PADROES = ['gemini-3.5-flash-lite', 'gemini-4-hydrogen'];

export function modelosDeTexto(modelos: { name: string; supportedGenerationMethods?: string[] }[]): string[] {
  return modelos
    .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
    .map((m) => m.name.replace(/^models\//, ''))
    .filter((n) => n.startsWith('gemini-') && !/tts|image|live|audio|transcribe|embedding|omni/.test(n))
    .sort();
}

export function escolherModelo(disponiveis: string[], atual: string | undefined): string | undefined {
  if (atual && disponiveis.includes(atual)) return atual;
  return PADROES.find((p) => disponiveis.includes(p)) ?? disponiveis[0];
}
