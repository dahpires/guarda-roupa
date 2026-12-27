export const ABAS = [
  { id: 'catalogo', hash: '#/', nome: 'Catálogo' },
  { id: 'looks', hash: '#/looks', nome: 'Looks' },
  { id: 'medidas', hash: '#/medidas', nome: 'Medidas' },
  { id: 'ajustes', hash: '#/ajustes', nome: 'Ajustes' },
] as const;

export type Aba = (typeof ABAS)[number]['id'];

export type Rota =
  | { tela: Aba | 'nova' | 'lote' | 'completar' }
  | { tela: 'montar'; id?: string }
  | { tela: 'peca' | 'editar'; id: string };

export function rotaDoHash(hash: string): Rota {
  const peca = /^#\/peca\/([\w-]+)(\/editar)?$/.exec(hash);
  if (peca) return { tela: peca[2] ? 'editar' : 'peca', id: peca[1]! };
  const montar = /^#\/montar(?:\/([\w-]+))?$/.exec(hash);
  if (montar) return montar[1] ? { tela: 'montar', id: montar[1] } : { tela: 'montar' };
  const simples = /^#\/(looks|medidas|ajustes|nova|lote|completar)$/.exec(hash);
  return { tela: (simples?.[1] ?? 'catalogo') as Aba | 'nova' | 'lote' | 'completar' };
}
