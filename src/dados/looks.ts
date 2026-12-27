import { parDe, pecasDe, type Combo } from '../dominio/combinacao';
import type { Look, ParPreferido } from '../dominio/tipos';
import { banco } from './banco';
import { registrarAlteracao } from './config';

/** Toda mudança conta para o lembrete de backup. */
const alterar = (acao: () => Promise<unknown>) =>
  banco.transaction('rw', banco.looks, banco.pares, banco.config, async () => {
    await acao();
    await registrarAlteracao();
  });

export const salvarLook = (c: Combo) =>
  alterar(async () => {
    const look: Look = {
      id: crypto.randomUUID(),
      cimaId: c.cima.id,
      baixoId: c.baixo.id,
      tenisId: c.tenis.id,
      criadoEm: new Date().toISOString(),
    };
    if (c.casaco) look.casacoId = c.casaco.id;
    await banco.looks.add(look);
  });

export const renomearLook = (id: string, nome: string) =>
  alterar(() => banco.looks.update(id, { nome: nome.trim() || undefined }));

export const excluirLook = (id: string) => alterar(() => banco.looks.delete(id));

const paresDoCombo = (c: Combo) => {
  const p = pecasDe(c);
  return p.flatMap((a, i) => p.slice(i + 1).map((b) => parDe(a.id, b.id)));
};

export const gostou = (c: Combo, pares: ParPreferido[]) =>
  paresDoCombo(c).every((x) => pares.some((p) => p.aId === x.aId && p.bId === x.bId && p.valor === 'gostei'));

/** Marca todos os pares do look; um segundo toque desmarca. */
export const alternarGostei = (c: Combo) =>
  alterar(async () => {
    const atuais = await banco.pares.toArray();
    const meus = paresDoCombo(c);
    if (gostou(c, atuais)) await banco.pares.bulkDelete(meus.map((p): [string, string] => [p.aId, p.bId]));
    else await banco.pares.bulkPut(meus.map((p) => ({ ...p, valor: 'gostei' as const })));
  });

export const bloquearPar = (a: string, b: string) =>
  alterar(() => banco.pares.put({ ...parDe(a, b), valor: 'bloqueado' }));

export const desbloquearPar = (p: ParPreferido) => alterar(() => banco.pares.delete([p.aId, p.bId]));
