import { afterEach, describe, expect, it, vi } from 'vitest';
import { gerarFicha, listarModelos } from './cliente';
import { classificar } from './erros';

const resposta = (status: number, corpo: unknown) => new Response(JSON.stringify(corpo), { status });
const ok = (texto: string) => resposta(200, { candidates: [{ content: { parts: [{ text: texto }] }, finishReason: 'STOP' }] });
const pedido = { chave: 'CHAVE', modelo: 'gemini-x', fotos: ['AAA'], espera: 0 };

function simular(...respostas: (Response | Error)[]) {
  const fetch = vi.fn(async (_url: string, _init?: RequestInit) => {
    const r = respostas.shift()!;
    if (r instanceof Error) throw r;
    return r;
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
}
afterEach(() => vi.unstubAllGlobals());

describe('gerarFicha', () => {
  it('manda a chave no cabeçalho, nunca na URL', async () => {
    const fetch = simular(ok('{"categoria":"calca"}'));
    await expect(gerarFicha(pedido)).resolves.toEqual({ categoria: 'calca' });
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).not.toContain('CHAVE');
    expect(init!.headers).toMatchObject({ 'x-goog-api-key': 'CHAVE' });
  });
  it.each([429, 500, 503])('repete uma única vez no erro %i', async (status) => {
    const fetch = simular(resposta(status, {}), resposta(status, {}), ok('{}'));
    await expect(gerarFicha(pedido)).rejects.toMatchObject({ tipo: status === 429 ? 'limite' : 'servidor' });
    expect(fetch).toHaveBeenCalledTimes(2);
  });
  it('não repete em erro do pedido', async () => {
    const fetch = simular(resposta(403, {}));
    await expect(gerarFicha(pedido)).rejects.toMatchObject({ tipo: 'chave' });
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it.each<[string, Response | Error, string]>([
    ['sem internet', new TypeError('Failed to fetch'), 'sem-internet'],
    ['bloqueio do pedido', resposta(200, { promptFeedback: { blockReason: 'SAFETY' } }), 'recusado'],
    ['bloqueio da resposta', resposta(200, { candidates: [{ finishReason: 'PROHIBITED_CONTENT' }] }), 'recusado'],
    ['texto que não é JSON', ok('não sei'), 'resposta'],
    ['nenhum campo válido', ok('{"categoria":"chapeu"}'), 'resposta'],
  ])('%s', async (_, r, tipo) => {
    simular(r);
    await expect(gerarFicha(pedido)).rejects.toMatchObject({ tipo });
  });
});

it('lista os modelos de todas as páginas', async () => {
  const m = (n: string) => ({ name: `models/${n}`, supportedGenerationMethods: ['generateContent'] });
  simular(resposta(200, { models: [m('gemini-b')], nextPageToken: 't' }), resposta(200, { models: [m('gemini-a')] }));
  await expect(listarModelos('CHAVE')).resolves.toEqual(['gemini-a', 'gemini-b']);
});

describe('classificar', () => {
  it.each<[number, object, string]>([
    [400, { error: { status: 'INVALID_ARGUMENT', details: [{ reason: 'API_KEY_INVALID' }] } }, 'chave'],
    [401, {}, 'chave'],
    [402, {}, 'cobranca'],
    [400, { error: { status: 'FAILED_PRECONDITION', message: 'Enable billing.' } }, 'cobranca'],
    [400, { error: { status: 'FAILED_PRECONDITION', message: 'User location is not supported.' } }, 'regiao'],
    [403, { error: { message: 'Your project needs billing verification.' } }, 'cobranca'],
    [403, { error: { message: 'Your API key was reported as leaked.' } }, 'chave'],
    [404, {}, 'modelo'],
    [429, {}, 'limite'],
    [400, {}, 'resposta'],
  ])('%i %j', (status, corpo, tipo) => expect(classificar(status, corpo).tipo).toBe(tipo));
});
