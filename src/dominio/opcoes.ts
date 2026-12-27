import type { Categoria, Clima, Cor, Estampa, Peca } from './tipos';

export const CATEGORIAS: { id: Categoria; nome: string }[] = [
  { id: 'camiseta', nome: 'Camiseta' },
  { id: 'camisa', nome: 'Camisa de botão' },
  { id: 'casaco', nome: 'Casaco' },
  { id: 'calca', nome: 'Calça' },
  { id: 'bermuda', nome: 'Bermuda' },
  { id: 'tenis', nome: 'Tênis' },
];

export const CORES: { id: Cor; nome: string; hex: string }[] = [
  { id: 'preto', nome: 'Preto', hex: '#1C1C1E' },
  { id: 'branco', nome: 'Branco', hex: '#F5F5F2' },
  { id: 'cinza', nome: 'Cinza', hex: '#8A8D91' },
  { id: 'bege', nome: 'Bege', hex: '#D2BE9C' },
  { id: 'marrom', nome: 'Marrom', hex: '#6B4429' },
  { id: 'marinho', nome: 'Marinho', hex: '#1F2A44' },
  { id: 'azul', nome: 'Azul', hex: '#3B6BA5' },
  { id: 'azul-claro', nome: 'Azul-claro', hex: '#A9C8E8' },
  { id: 'verde', nome: 'Verde', hex: '#3F8F4F' },
  { id: 'verde-militar', nome: 'Verde-militar', hex: '#5A5D3A' },
  { id: 'amarelo', nome: 'Amarelo', hex: '#E8C23A' },
  { id: 'laranja', nome: 'Laranja', hex: '#E07B2E' },
  { id: 'vermelho', nome: 'Vermelho', hex: '#C8282D' },
  { id: 'vinho', nome: 'Vinho', hex: '#6A1B2D' },
  { id: 'rosa', nome: 'Rosa', hex: '#E79AB0' },
  { id: 'roxo', nome: 'Roxo', hex: '#6B4A9C' },
];

export const hexDaCor = (cor: Cor) => CORES.find((c) => c.id === cor)!.hex;

export const ESTAMPAS: { id: Estampa; nome: string }[] = [
  { id: 'lisa', nome: 'Lisa' },
  { id: 'listrada', nome: 'Listrada' },
  { id: 'xadrez', nome: 'Xadrez' },
  { id: 'estampada', nome: 'Estampada' },
  { id: 'outra', nome: 'Outra' },
];

export const CLIMAS: { id: Clima; nome: string }[] = [
  { id: 'quente', nome: 'Quente' },
  { id: 'ameno', nome: 'Ameno' },
  { id: 'frio', nome: 'Frio' },
];

export const FORMALIDADES: { id: Peca['formalidade']; nome: string }[] = [
  { id: 1, nome: '1 Esporte' },
  { id: 2, nome: '2 Casual' },
  { id: 3, nome: '3 Casual arrumado' },
  { id: 4, nome: '4 Social leve' },
  { id: 5, nome: '5 Social' },
];

export const MANGAS: { id: NonNullable<Peca['manga']>; nome: string }[] = [
  { id: 'curta', nome: 'Curta' },
  { id: 'longa', nome: 'Longa' },
  { id: 'sem', nome: 'Sem manga' },
];

export const TEM_MANGA: Categoria[] = ['camiseta', 'camisa', 'casaco'];

export const nomeDe = <T,>(lista: { id: T; nome: string }[], id: T | undefined) =>
  lista.find((o) => o.id === id)?.nome;
