export type Categoria = 'camiseta' | 'camisa' | 'casaco' | 'calca' | 'bermuda' | 'tenis';
export type Cor = 'preto' | 'branco' | 'cinza' | 'bege' | 'marrom' | 'marinho' | 'azul'
  | 'azul-claro' | 'verde' | 'verde-militar' | 'amarelo' | 'laranja'
  | 'vermelho' | 'vinho' | 'rosa' | 'roxo';
export type Estampa = 'lisa' | 'listrada' | 'xadrez' | 'estampada' | 'outra';
export type Clima = 'quente' | 'ameno' | 'frio';

export interface Peca {
  id: string;
  status: 'rascunho' | 'ativa' | 'arquivada';
  categoria?: Categoria;          // obrigatória quando ativa
  fotoFrenteId: string;
  fotoVersoId?: string;
  corPrincipal?: Cor;             // obrigatória quando ativa
  corHex?: string;                // tom real, para ordenar o filtro
  coresSecundarias: Cor[];        // até 3
  estampa: Estampa;               // padrão: lisa
  formalidade: 1 | 2 | 3 | 4 | 5; // 1 = esporte, 5 = social
  climas: Clima[];                // ao menos 1
  manga?: 'curta' | 'longa' | 'sem';
  marca?: string;
  tamanho?: string;
  notas?: string;
  camposEditados: string[];       // campos que a IA não pode alterar
  criadaEm: string;
  atualizadaEm: string;
}

export interface Imagem { id: string; blob: Blob; miniatura: Blob; largura: number; altura: number; }

export interface Look {
  id: string;
  nome?: string;
  cimaId: string;                 // camiseta ou camisa
  casacoId?: string;
  baixoId: string;                // calça ou bermuda
  tenisId: string;
  criadoEm: string;
}

export interface Simulacao { id: string; chave: string; imagemId: string; modelo: string; criadaEm: string; }

// ids em ordem alfabética
export interface ParPreferido { aId: string; bId: string; valor: 'gostei' | 'bloqueado'; }

export interface MedidaCorpo { id: string; data: string; valores: Record<string, number>; }
export interface PecaReferencia { id: string; nome: string; tipo: 'cima' | 'baixo' | 'tenis'; valores: Record<string, number>; notas?: string; }
export interface TamanhoMarca { id: string; marca: string; categoria: Categoria; tamanho: string; notas?: string; }

export interface Config {
  chaveGemini?: string;           // nunca vai para backup nem log
  modeloTexto?: string;
  modeloImagem?: string;
  limiteImagensMes: number;       // padrão: 30
  contagemImagens: Record<string, number>; // 'AAAA-MM' -> total
  fotoCorpoId?: string;
  verEmMimAtivo: boolean;         // padrão: false
  ultimoBackupEm?: string;
  alteracoesDesdeBackup: number;
}
