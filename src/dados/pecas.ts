import type { Peca } from '../dominio/tipos';
import { banco } from './banco';
import { processarFoto } from './imagens';

export async function criarRascunho(arquivo: Blob): Promise<void> {
  const imagem = await processarFoto(arquivo);
  const agora = new Date().toISOString();
  const peca: Peca = {
    id: crypto.randomUUID(),
    status: 'rascunho',
    fotoFrenteId: imagem.id,
    coresSecundarias: [],
    estampa: 'lisa',
    formalidade: 1,
    climas: ['quente', 'ameno', 'frio'],
    camposEditados: [],
    criadaEm: agora,
    atualizadaEm: agora,
  };
  await banco.transaction('rw', banco.imagens, banco.pecas, async () => {
    await banco.imagens.add(imagem);
    await banco.pecas.add(peca);
  });
}
