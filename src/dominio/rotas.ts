export const ROTAS = [
  { id: 'catalogo', hash: '#/', nome: 'Catálogo' },
  { id: 'looks', hash: '#/looks', nome: 'Looks' },
  { id: 'medidas', hash: '#/medidas', nome: 'Medidas' },
  { id: 'ajustes', hash: '#/ajustes', nome: 'Ajustes' },
] as const;

export type Rota = (typeof ROTAS)[number]['id'];

export function rotaDoHash(hash: string): Rota {
  return ROTAS.find((r) => r.hash === hash)?.id ?? 'catalogo';
}
