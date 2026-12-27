import { modelosDeTexto, validarSugestao, type Sugestao } from '../dominio/ia';
import { classificar, ErroGemini } from './erros';
import { ESQUEMA_FICHA, PROMPT_FICHA } from './prompts';

const BASE = 'https://generativelanguage.googleapis.com/v1beta';
const TEMPO_LIMITE = 30_000;
const RECUSAS = ['SAFETY', 'RECITATION', 'BLOCKLIST', 'PROHIBITED_CONTENT', 'SPII', 'IMAGE_SAFETY', 'IMAGE_PROHIBITED_CONTENT', 'IMAGE_RECITATION'];

/** A chave vai só no cabeçalho. Nada daqui é escrito em log. */
async function chamar(caminho: string, chave: string, corpo?: unknown, cancelar?: AbortSignal): Promise<any> {
  const limite = AbortSignal.timeout(TEMPO_LIMITE);
  const signal = cancelar ? AbortSignal.any([cancelar, limite]) : limite;
  let resposta: Response;
  let dados: unknown;
  try {
    resposta = await fetch(`${BASE}/${caminho}`, {
      method: corpo ? 'POST' : 'GET',
      headers: { 'x-goog-api-key': chave, ...(corpo ? { 'Content-Type': 'application/json' } : {}) },
      body: corpo ? JSON.stringify(corpo) : undefined,
      signal,
    });
    dados = await resposta.json().catch(() => undefined);
  } catch (e) {
    if (cancelar?.aborted) throw e;
    throw new ErroGemini(limite.aborted ? 'demora' : 'sem-internet');
  }
  if (!resposta.ok) throw Object.assign(classificar(resposta.status, dados), { status: resposta.status });
  return dados;
}

export async function listarModelos(chave: string, cancelar?: AbortSignal): Promise<string[]> {
  const todos = [];
  let pagina = '';
  do {
    const d = await chamar(`models?pageSize=1000${pagina && `&pageToken=${encodeURIComponent(pagina)}`}`, chave, undefined, cancelar);
    todos.push(...(d?.models ?? []));
    pagina = d?.nextPageToken ?? '';
  } while (pagina);
  return modelosDeTexto(todos);
}

/** Listar modelos não confere a cobrança; por isso o teste faz uma geração mínima. */
export async function testarModelo(chave: string, modelo: string) {
  await chamar(`models/${encodeURIComponent(modelo)}:generateContent`, chave, {
    contents: [{ parts: [{ text: 'Responda apenas: ok' }] }],
  });
}

interface PedidoDeFicha {
  chave: string;
  modelo: string;
  /** JPEG em base64, frente primeiro. */
  fotos: string[];
  cancelar?: AbortSignal;
  /** Espera antes da única repetição. */
  espera?: number;
}

export async function gerarFicha({ chave, modelo, fotos, cancelar, espera = 2000 }: PedidoDeFicha): Promise<Sugestao> {
  const corpo = {
    contents: [{ parts: [{ text: PROMPT_FICHA }, ...fotos.map((data) => ({ inlineData: { mimeType: 'image/jpeg', data } }))] }],
    generationConfig: { responseMimeType: 'application/json', responseJsonSchema: ESQUEMA_FICHA },
  };
  const pedir = () => chamar(`models/${encodeURIComponent(modelo)}:generateContent`, chave, corpo, cancelar);
  let dados;
  try {
    dados = await pedir();
  } catch (e) {
    const status = (e as { status?: number }).status ?? 0;
    if (status !== 429 && status < 500) throw e;
    await new Promise((ok) => setTimeout(ok, espera));
    cancelar?.throwIfAborted();
    dados = await pedir();
  }

  const candidato = dados?.candidates?.[0];
  if (dados?.promptFeedback?.blockReason || RECUSAS.includes(candidato?.finishReason)) throw new ErroGemini('recusado');
  const texto = (candidato?.content?.parts ?? [])
    .filter((p: { thought?: boolean }) => !p.thought)
    .map((p: { text?: string }) => p.text ?? '')
    .join('');
  let sugestao: Sugestao;
  try {
    sugestao = validarSugestao(JSON.parse(texto));
  } catch {
    throw new ErroGemini('resposta');
  }
  if (!Object.keys(sugestao).length) throw new ErroGemini('resposta');
  return sugestao;
}
