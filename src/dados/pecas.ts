import { novoRascunho, sugerirCor } from '../dominio/peca';
import type { Peca } from '../dominio/tipos';
import { banco } from './banco';
import { processarFoto } from './imagens';

const agora = () => new Date().toISOString();

export async function criarRascunho(arquivo: Blob): Promise<string> {
  const { imagem, analise } = await processarFoto(arquivo);
  const peca = sugerirCor(novoRascunho(crypto.randomUUID(), imagem.id, agora()), analise);
  await banco.transaction('rw', banco.imagens, banco.pecas, async () => {
    await banco.imagens.add(imagem);
    await banco.pecas.add(peca);
  });
  return peca.id;
}

export async function salvarPeca(peca: Peca): Promise<void> {
  await banco.transaction('rw', banco.pecas, async () => {
    const atual = await banco.pecas.get(peca.id);
    if (!atual) return;
    // As fotos têm operações próprias; o formulário não pode desfazê-las.
    const nova: Peca = { ...peca, fotoFrenteId: atual.fotoFrenteId, atualizadaEm: agora() };
    if (atual.corHex) nova.corHex = atual.corHex;
    if (atual.fotoVersoId) nova.fotoVersoId = atual.fotoVersoId;
    else delete nova.fotoVersoId;
    await banco.pecas.put(nova);
  });
}

/** Devolve a peça já gravada. A cor só é analisada na foto da frente. */
export async function trocarFoto(id: string, lado: 'fotoFrenteId' | 'fotoVersoId', arquivo: Blob) {
  const { imagem, analise } = await processarFoto(arquivo);
  return banco.transaction('rw', banco.imagens, banco.pecas, async () => {
    const peca = await banco.pecas.get(id);
    if (!peca) return;
    const antiga = peca[lado];
    let nova: Peca = { ...peca, [lado]: imagem.id, atualizadaEm: agora() };
    if (lado === 'fotoFrenteId') nova = sugerirCor(nova, analise);
    await banco.imagens.add(imagem);
    await banco.pecas.put(nova);
    if (antiga) await banco.imagens.delete(antiga);
    return nova;
  });
}

export async function removerVerso(id: string) {
  await banco.transaction('rw', banco.imagens, banco.pecas, async () => {
    const peca = await banco.pecas.get(id);
    if (!peca?.fotoVersoId) return;
    await banco.imagens.delete(peca.fotoVersoId);
    await banco.pecas.update(id, { fotoVersoId: undefined, atualizadaEm: agora() });
  });
}

/** Move a foto deste rascunho para o verso da peça anterior e apaga o rascunho. */
export async function juntarComoVerso(rascunhoId: string, anteriorId: string) {
  await banco.transaction('rw', banco.imagens, banco.pecas, async () => {
    const [rascunho, anterior] = await banco.pecas.bulkGet([rascunhoId, anteriorId]);
    if (rascunho?.status !== 'rascunho' || rascunho.fotoVersoId || !anterior || anterior.fotoVersoId) return;
    await banco.pecas.update(anterior.id, { fotoVersoId: rascunho.fotoFrenteId, atualizadaEm: agora() });
    await banco.pecas.delete(rascunho.id);
  });
}

export async function arquivar(id: string, arquivada: boolean) {
  await banco.pecas.update(id, { status: arquivada ? 'arquivada' : 'ativa', atualizadaEm: agora() });
}

/** Apaga a peça com fotos, looks, simulações e preferências ligadas a ela. */
export async function excluirPeca(id: string) {
  const tabelas = [banco.pecas, banco.imagens, banco.looks, banco.simulacoes, banco.pares];
  await banco.transaction('rw', tabelas, async () => {
    const peca = await banco.pecas.get(id);
    if (!peca) return;
    const simulacoes = await banco.simulacoes.filter((s) => s.chave.includes(id)).toArray();
    const fotos = [peca.fotoFrenteId, peca.fotoVersoId, ...simulacoes.map((s) => s.imagemId)];
    await banco.imagens.bulkDelete(fotos.filter((f): f is string => !!f));
    await banco.simulacoes.bulkDelete(simulacoes.map((s) => s.id));
    await banco.looks.filter((l) => [l.cimaId, l.casacoId, l.baixoId, l.tenisId].includes(id)).delete();
    await banco.pares.where('aId').equals(id).delete();
    await banco.pares.where('bId').equals(id).delete();
    await banco.pecas.delete(id);
  });
}
