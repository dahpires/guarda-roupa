import { TIPOS_DE_REFERENCIA } from './medidas';
import { CATEGORIAS, CLIMAS, CORES, ESTAMPAS, FORMALIDADES, MANGAS } from './opcoes';
import type { Config, Look, MedidaCorpo, ParPreferido, Peca, PecaReferencia, Simulacao, TamanhoMarca } from './tipos';

export interface ImagemNoBackup {
  id: string;
  largura: number;
  altura: number;
  sha256: string;
  sha256Miniatura: string;
}

/** Conteúdo de dados.json. As medidas são opcionais: backups antigos não as têm. */
export interface DadosBackup {
  versao: 1;
  criadoEm: string;
  pecas: Peca[];
  looks: Look[];
  simulacoes: Simulacao[];
  pares: ParPreferido[];
  config: Config;
  imagens: ImagemNoBackup[];
  medidas?: MedidaCorpo[];
  referencias?: PecaReferencia[];
  tamanhos?: TamanhoMarca[];
}

export class ErroDeBackup extends Error {}
export const corrompido = () => new ErroDeBackup('O arquivo está corrompido ou não é um backup do Guarda-roupa.');

type Objeto = Record<string, unknown>;
const exigir = (condicao: unknown) => {
  if (!condicao) throw corrompido();
};
const objeto = (v: unknown): Objeto => {
  exigir(typeof v === 'object' && v !== null && !Array.isArray(v));
  return v as Objeto;
};
const lista = (v: unknown) => {
  exigir(Array.isArray(v));
  return (v as unknown[]).map(objeto);
};
const texto = (v: unknown) => typeof v === 'string' && v !== '';
const opcional = (v: unknown, valido: (v: unknown) => unknown) => v === undefined || valido(v);
const numero = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const um = (opcoes: { id: unknown }[]) => (v: unknown) => opcoes.some((o) => o.id === v);
const varios = (opcoes: { id: unknown }[]) => (v: unknown) => Array.isArray(v) && v.every(um(opcoes));
const unicos = (ids: unknown[]) => new Set(ids).size === ids.length;

/** Confere o arquivo inteiro antes de qualquer gravação. */
export function validarDados(bruto: unknown): DadosBackup {
  const d = objeto(bruto);
  if (typeof d.versao === 'number' && d.versao > 1) {
    throw new ErroDeBackup('Este backup foi feito por uma versão mais nova do app. Atualize o app e tente de novo.');
  }
  exigir(d.versao === 1 && texto(d.criadoEm));

  const imagens = lista(d.imagens);
  for (const i of imagens) {
    exigir(typeof i.id === 'string' && /^[\w-]+$/.test(i.id));
    exigir(numero(i.largura) && numero(i.altura) && texto(i.sha256) && texto(i.sha256Miniatura));
  }
  const fotos = new Set(imagens.map((i) => i.id));
  const foto = (v: unknown) => fotos.has(v);

  const pecas = lista(d.pecas);
  for (const p of pecas) {
    exigir(texto(p.id) && um([{ id: 'rascunho' }, { id: 'ativa' }, { id: 'arquivada' }])(p.status));
    exigir(foto(p.fotoFrenteId) && opcional(p.fotoVersoId, foto));
    exigir(opcional(p.categoria, um(CATEGORIAS)) && opcional(p.corPrincipal, um(CORES)));
    exigir(p.status === 'rascunho' || (p.categoria && p.corPrincipal));
    exigir(varios(CORES)(p.coresSecundarias) && um(ESTAMPAS)(p.estampa) && um(FORMALIDADES)(p.formalidade));
    exigir(varios(CLIMAS)(p.climas) && (p.climas as unknown[]).length > 0 && opcional(p.manga, um(MANGAS)));
    exigir(opcional(p.corHex, (v) => typeof v === 'string' && /^#[0-9A-F]{6}$/i.test(v)));
    exigir([p.marca, p.tamanho, p.notas].every((v) => opcional(v, (t) => typeof t === 'string')));
    exigir(Array.isArray(p.camposEditados) && p.camposEditados.every(texto));
    exigir(texto(p.criadaEm) && texto(p.atualizadaEm));
  }
  const ids = new Set(pecas.map((p) => p.id));
  const peca = (v: unknown) => ids.has(v);

  const looks = lista(d.looks);
  for (const l of looks) {
    exigir(texto(l.id) && texto(l.criadoEm) && peca(l.cimaId) && peca(l.baixoId) && peca(l.tenisId));
    exigir(opcional(l.casacoId, peca) && opcional(l.nome, (v) => typeof v === 'string'));
  }
  const simulacoes = lista(d.simulacoes);
  for (const s of simulacoes) {
    exigir(texto(s.id) && texto(s.chave) && texto(s.modelo) && texto(s.criadaEm) && foto(s.imagemId));
  }
  const pares = lista(d.pares);
  for (const p of pares) exigir(peca(p.aId) && peca(p.bId) && (p.valor === 'gostei' || p.valor === 'bloqueado'));

  exigir([imagens, pecas, looks, simulacoes].every((t) => unicos(t.map((r) => r.id))));
  exigir(unicos(pares.map((p) => `${p.aId}|${p.bId}`)));

  const valores = (v: unknown) => Object.values(objeto(v)).every((n) => numero(n) && (n as number) > 0);
  const medidas = lista(d.medidas ?? []);
  for (const m of medidas) exigir(texto(m.id) && texto(m.data) && valores(m.valores));
  const referencias = lista(d.referencias ?? []);
  for (const r of referencias) {
    exigir(texto(r.id) && texto(r.nome) && um(TIPOS_DE_REFERENCIA)(r.tipo) && valores(r.valores));
    exigir(opcional(r.notas, (v) => typeof v === 'string'));
  }
  const tamanhos = lista(d.tamanhos ?? []);
  for (const t of tamanhos) {
    exigir(texto(t.id) && texto(t.marca) && texto(t.tamanho) && um(CATEGORIAS)(t.categoria));
    exigir(opcional(t.notas, (v) => typeof v === 'string'));
  }
  exigir([medidas, referencias, tamanhos].every((t) => unicos(t.map((r) => r.id))));

  const { chaveGemini: _, ...config } = objeto(d.config);
  exigir(numero(config.limiteImagensMes) && numero(config.alteracoesDesdeBackup));
  exigir(Object.values(objeto(config.contagemImagens)).every(numero) && typeof config.verEmMimAtivo === 'boolean');
  exigir(opcional(config.fotoCorpoId, foto));
  exigir([config.modeloTexto, config.modeloImagem, config.ultimoBackupEm].every((v) => opcional(v, texto)));

  return { ...d, config } as unknown as DadosBackup;
}

const DIA = 86_400_000;
export const DIAS_DE_ADIAMENTO = 3;

interface Situacao {
  alteracoes: number;
  ultimoBackupEm: string | undefined;
  primeiraPecaEm: string | undefined;
  adiadoAte: string | undefined;
  agora: Date;
}

/** 10 alterações, ou 14 dias com alguma alteração pendente. */
export function deveLembrar({ alteracoes, ultimoBackupEm, primeiraPecaEm, adiadoAte, agora }: Situacao): boolean {
  if (adiadoAte && new Date(adiadoAte) > agora) return false;
  if (alteracoes >= 10) return true;
  // Sem nenhum backup, o que já existe está pendente, mesmo com o contador zerado.
  const desde = ultimoBackupEm ?? primeiraPecaEm;
  const pendente = alteracoes > 0 || (!ultimoBackupEm && !!primeiraPecaEm);
  return pendente && !!desde && agora.getTime() - new Date(desde).getTime() >= 14 * DIA;
}

export function nomeDoArquivo(data: Date): string {
  const dois = (n: number) => String(n).padStart(2, '0');
  return `guarda-roupa-${data.getFullYear()}-${dois(data.getMonth() + 1)}-${dois(data.getDate())}.zip`;
}
