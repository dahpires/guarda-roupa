import { CATEGORIAS, nomeDe } from './opcoes';
import type { MedidaCorpo, PecaReferencia, TamanhoMarca } from './tipos';

export interface Campo {
  id: string;
  nome: string;
}

export const CAMPOS_DO_CORPO: Campo[] = [
  { id: 'pescoco', nome: 'Pescoço' },
  { id: 'ombro', nome: 'Ombro' },
  { id: 'peito', nome: 'Peito' },
  { id: 'cintura', nome: 'Cintura' },
  { id: 'quadril', nome: 'Quadril' },
  { id: 'braco', nome: 'Braço' },
  { id: 'entrepernas', nome: 'Entrepernas' },
  { id: 'pe', nome: 'Pé' },
];

export const TIPOS_DE_REFERENCIA: { id: PecaReferencia['tipo']; nome: string; campos: Campo[] }[] = [
  {
    id: 'cima',
    nome: 'Cima',
    campos: [
      { id: 'ombro', nome: 'Ombro' },
      { id: 'peito', nome: 'Peito' },
      { id: 'comprimento', nome: 'Comprimento' },
      { id: 'manga', nome: 'Manga' },
    ],
  },
  {
    id: 'baixo',
    nome: 'Baixo',
    campos: [
      { id: 'cintura', nome: 'Cintura' },
      { id: 'quadril', nome: 'Quadril' },
      { id: 'gancho', nome: 'Gancho' },
      { id: 'entrepernas', nome: 'Entrepernas' },
      { id: 'barra', nome: 'Barra' },
    ],
  },
  { id: 'tenis', nome: 'Tênis', campos: [{ id: 'palmilha', nome: 'Palmilha' }] },
];

const MAXIMO_CM = 500;

/** Lê o que foi digitado, com vírgula ou ponto. Campos vazios ficam de fora. */
export function lerValores(digitados: Record<string, string>) {
  const valores: Record<string, number> = {};
  const invalidos: string[] = [];
  for (const [campo, bruto] of Object.entries(digitados)) {
    const texto = bruto.trim();
    if (!texto) continue;
    const n = /^\d+([.,]\d+)?$/.test(texto) ? Number(texto.replace(',', '.')) : NaN;
    if (n > 0 && n <= MAXIMO_CM) valores[campo] = n;
    else invalidos.push(campo);
  }
  return { valores, invalidos };
}

export const escreverNumero = (n: number) => String(n).replace('.', ',');

/** Converte "AAAA-MM-DD" sem passar por Date, que mudaria o dia conforme o fuso. */
export const dataBr = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');

export const maisRecentes = (medidas: MedidaCorpo[]) => [...medidas].sort((a, b) => b.data.localeCompare(a.data));

export const resumoDosValores = (campos: Campo[], valores: Record<string, number>) =>
  campos
    .filter((c) => valores[c.id] !== undefined)
    .map((c) => `${c.nome.toLowerCase()} ${escreverNumero(valores[c.id]!)}`)
    .join('; ');

export function textoDasMedidas(corpo: MedidaCorpo[], referencias: PecaReferencia[], tamanhos: TamanhoMarca[]): string {
  const blocos: string[][] = [];
  const atual = maisRecentes(corpo)[0];
  if (atual) {
    blocos.push([
      `Corpo (cm), em ${dataBr(atual.data)}`,
      ...CAMPOS_DO_CORPO.filter((c) => atual.valores[c.id] !== undefined).map(
        (c) => `${c.nome}: ${escreverNumero(atual.valores[c.id]!)}`,
      ),
    ]);
  }
  if (referencias.length) {
    blocos.push([
      'Peças de referência (cm)',
      ...referencias.map((r) => {
        const tipo = TIPOS_DE_REFERENCIA.find((t) => t.id === r.tipo)!;
        const linha = `${r.nome} (${tipo.nome.toLowerCase()}): ${resumoDosValores(tipo.campos, r.valores)}.`;
        return r.notas ? `${linha} ${r.notas}` : linha;
      }),
    ]);
  }
  if (tamanhos.length) {
    blocos.push([
      'Tamanhos por marca',
      ...tamanhos.map((t) => {
        const linha = `${t.marca}, ${nomeDe(CATEGORIAS, t.categoria)!.toLowerCase()}: ${t.tamanho}`;
        return t.notas ? `${linha} (${t.notas})` : linha;
      }),
    ]);
  }
  return blocos.map((b) => b.join('\n')).join('\n\n');
}
