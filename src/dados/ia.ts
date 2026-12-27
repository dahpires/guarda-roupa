import { aplicarSugestao, escolherModelo, type Sugestao } from '../dominio/ia';
import { gerarFicha, listarModelos, testarModelo } from '../gemini/cliente';
import { ErroGemini } from '../gemini/erros';
import { banco } from './banco';
import { gravarConfig, lerConfig } from './config';
import { paraBase64 } from './imagens';

const LADO_PARA_IA = 768;

export async function mudarConfig(mudanca: { chaveGemini?: string | undefined; modeloTexto?: string }) {
  await banco.transaction('rw', banco.config, async () => {
    const config = { ...(await lerConfig()), ...mudanca };
    if (!config.chaveGemini) delete config.chaveGemini;
    await gravarConfig(config as Awaited<ReturnType<typeof lerConfig>>);
  });
}

async function chaveAtual() {
  const { chaveGemini } = await lerConfig();
  if (!chaveGemini) throw new ErroGemini('sem-chave');
  if (!navigator.onLine) throw new ErroGemini('sem-internet');
  return chaveGemini;
}

/** Usa o modelo escolhido em Ajustes; sem escolha, sugere um entre os disponíveis. */
async function modeloAtual(chave: string, cancelar?: AbortSignal) {
  const { modeloTexto } = await lerConfig();
  if (modeloTexto) return modeloTexto;
  const modelo = escolherModelo(await listarModelos(chave, cancelar), undefined);
  if (!modelo) throw new ErroGemini('modelo');
  await mudarConfig({ modeloTexto: modelo });
  return modelo;
}

/** Envia só as fotos desta peça e devolve a sugestão, sem gravar. */
export async function pedirSugestao(pecaId: string, cancelar?: AbortSignal): Promise<Sugestao> {
  const chave = await chaveAtual();
  const modelo = await modeloAtual(chave, cancelar);
  const peca = await banco.pecas.get(pecaId);
  if (!peca) throw new ErroGemini('resposta');
  const imagens = await banco.imagens.bulkGet([peca.fotoFrenteId, ...(peca.fotoVersoId ? [peca.fotoVersoId] : [])]);
  const fotos = await Promise.all(imagens.flatMap((i) => (i ? [paraBase64(i.blob, LADO_PARA_IA)] : [])));
  return gerarFicha({ chave, modelo, fotos, cancelar });
}

export async function gravarSugestao(pecaId: string, sugestao: Sugestao) {
  await banco.transaction('rw', banco.pecas, async () => {
    const peca = await banco.pecas.get(pecaId);
    if (peca?.status !== 'rascunho') return;
    await banco.pecas.put({ ...aplicarSugestao(peca, sugestao), atualizadaEm: new Date().toISOString() });
  });
}

export async function testarChave() {
  const chave = await chaveAtual();
  const modelos = await listarModelos(chave);
  const modelo = escolherModelo(modelos, (await lerConfig()).modeloTexto);
  if (!modelo) throw new ErroGemini('modelo');
  await testarModelo(chave, modelo);
  await mudarConfig({ modeloTexto: modelo });
  return modelos;
}
