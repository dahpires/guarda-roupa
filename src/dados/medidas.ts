import type { MedidaCorpo, PecaReferencia, TamanhoMarca } from '../dominio/tipos';
import { banco } from './banco';
import { registrarAlteracao } from './config';

/** Toda mudança conta para o lembrete de backup. */
const alterar = (acao: () => Promise<unknown>) =>
  banco.transaction('rw', banco.medidas, banco.referencias, banco.tamanhos, banco.config, async () => {
    await acao();
    await registrarAlteracao();
  });

export const gravarMedida = (m: MedidaCorpo) => alterar(() => banco.medidas.put(m));
export const excluirMedida = (id: string) => alterar(() => banco.medidas.delete(id));
export const gravarReferencia = (r: PecaReferencia) => alterar(() => banco.referencias.put(r));
export const excluirReferencia = (id: string) => alterar(() => banco.referencias.delete(id));
export const gravarTamanho = (t: TamanhoMarca) => alterar(() => banco.tamanhos.put(t));
export const excluirTamanho = (id: string) => alterar(() => banco.tamanhos.delete(id));
