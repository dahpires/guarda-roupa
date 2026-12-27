/** Lembra quais rascunhos vieram do mesmo lote, para oferecer "É o verso da anterior". */
const chave = (pecaId: string) => `lote:${pecaId}`;

export const marcarLote = (pecaId: string, loteId: string) => localStorage.setItem(chave(pecaId), loteId);

export function mesmoLote(a: string, b: string): boolean {
  const lote = localStorage.getItem(chave(a));
  return lote !== null && lote === localStorage.getItem(chave(b));
}
