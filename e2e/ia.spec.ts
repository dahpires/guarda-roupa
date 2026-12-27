import { expect, test, type Page, type Route } from '@playwright/test';
import { adicionarFoto, fotoGerada, toque } from './apoio';

// A API é sempre simulada. O service worker fica de fora para o Playwright ver os pedidos.
test.use({ serviceWorkers: 'block' });

const FICHA = {
  categoria: 'camisa', corPrincipal: 'vinho', corHex: '#6A1B2D', coresSecundarias: ['branco'],
  estampa: 'xadrez', formalidade: 4, climas: ['ameno'], manga: 'longa', marca: 'Exemplo',
};
const json = (rota: Route, status: number, corpo: unknown) =>
  rota.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(corpo) });
const geracao = (rota: Route, ficha: unknown = FICHA) =>
  json(rota, 200, { candidates: [{ content: { parts: [{ text: JSON.stringify(ficha) }] }, finishReason: 'STOP' }] });

interface Pedido { url: string; chave?: string; corpo: any }

async function simular(page: Page, gerar: (rota: Route, n: number) => Promise<unknown> = (r) => geracao(r)) {
  const pedidos: Pedido[] = [];
  await page.route('https://generativelanguage.googleapis.com/**', async (rota) => {
    const pedido = rota.request();
    if (pedido.method() === 'OPTIONS') {
      return rota.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } });
    }
    if (pedido.method() === 'GET') {
      return json(rota, 200, { models: ['gemini-4-hydrogen', 'gemini-3.5-flash-lite'].map((n) => ({ name: `models/${n}`, supportedGenerationMethods: ['generateContent'] })) });
    }
    const corpo = pedido.postDataJSON();
    if (!corpo.generationConfig) return geracao(rota, 'ok'); // teste da chave
    pedidos.push({ url: pedido.url(), chave: pedido.headers()['x-goog-api-key'], corpo });
    return gerar(rota, pedidos.length);
  });
  return pedidos;
}

async function cadastrarChave(page: Page) {
  await page.goto('./#/ajustes');
  await page.getByLabel('Chave do Gemini').fill('CHAVE-FALSA');
  await page.getByRole('button', { name: 'Testar' }).click();
  await expect(page.getByText('A chave funciona.')).toBeVisible();
}

const marcado = (page: Page, grupo: string, nome: string) =>
  expect(page.getByRole('group', { name: grupo, exact: true }).getByRole('button', { name: nome, exact: true })).toHaveAttribute('aria-pressed', 'true');

test.beforeEach(async ({ page }) => {
  await page.goto('./');
});

test('testa a chave, escolhe o modelo e apaga', async ({ page }) => {
  await simular(page);
  await cadastrarChave(page);
  await expect(page.getByLabel('Chave do Gemini')).toHaveValue('');
  await expect(page.getByLabel('Chave do Gemini')).toHaveAttribute('type', 'password');
  await marcado(page, 'Modelo para preencher a ficha', 'gemini-3.5-flash-lite');
  await toque(page, 'Modelo para preencher a ficha', 'gemini-4-hydrogen');
  await marcado(page, 'Modelo para preencher a ficha', 'gemini-4-hydrogen');
  await page.getByRole('button', { name: 'Apagar chave' }).click();
  await expect(page.getByPlaceholder('Cole a chave aqui')).toBeVisible();
});

test('preenche a ficha sem mudar o que foi editado à mão', async ({ page }) => {
  const pedidos = await simular(page);
  await cadastrarChave(page);
  await page.goto('./#/');
  await adicionarFoto(page);
  await page.getByLabel('Verso: galeria').setInputFiles(await fotoGerada(page, '#c8282d'));
  await expect(page.getByRole('img', { name: 'Verso' })).toBeVisible();
  await toque(page, 'Cor principal', 'Preto');
  await page.getByLabel('Marca').fill('Minha marca');
  expect(pedidos).toHaveLength(0); // nada sai do aparelho sem o toque

  await page.getByRole('button', { name: 'Preencher com IA' }).click();
  await expect(page.getByText('Preenchido com IA.')).toBeVisible();
  await marcado(page, 'Categoria', 'Camisa de botão');
  await marcado(page, 'Estampa', 'Xadrez');
  await marcado(page, 'Manga', 'Longa');
  await marcado(page, 'Cor principal', 'Preto');
  await expect(page.getByLabel('Marca')).toHaveValue('Minha marca');

  const { url, chave, corpo } = pedidos[0]!;
  expect(url).toContain('models/gemini-3.5-flash-lite:generateContent');
  expect(url).not.toContain('CHAVE');
  expect(chave).toBe('CHAVE-FALSA');
  const fotos = corpo.contents[0].parts.slice(1);
  expect(fotos).toHaveLength(2);
  const lado = await page.evaluate(async (b64) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const i = await createImageBitmap(new Blob([bytes]));
    return Math.max(i.width, i.height);
  }, fotos[0].inlineData.data);
  expect(lado).toBe(768);

  await page.reload();
  await marcado(page, 'Categoria', 'Camisa de botão');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: 'Camisa de botão' })).toBeVisible();
});

test('cada erro mostra sua mensagem e o cadastro manual continua', async ({ page }) => {
  let atual: (r: Route) => Promise<unknown> = (r) => geracao(r);
  await simular(page, (r) => atual(r));
  await adicionarFoto(page);
  const preencher = () => page.getByRole('button', { name: 'Preencher com IA' }).click();
  await preencher();
  await expect(page.getByRole('alert')).toContainText('Cadastre sua chave');
  await page.getByRole('link', { name: 'Abrir Ajustes' }).click();
  await cadastrarChave(page);
  await page.goto('./#/completar');

  const casos: [string, (r: Route) => Promise<unknown>][] = [
    ['Chave inválida', (r) => json(r, 400, { error: { details: [{ reason: 'API_KEY_INVALID' }] } })],
    ['Cobrança inativa', (r) => json(r, 402, {})],
    ['Limite de uso', (r) => json(r, 429, {})],
    ['recusou analisar', (r) => json(r, 200, { promptFeedback: { blockReason: 'SAFETY' } })],
    ['resposta inválida', (r) => geracao(r, 'texto solto')],
    ['Sem internet', (r) => r.abort('internetdisconnected')],
  ];
  for (const [mensagem, resposta] of casos) {
    atual = resposta;
    await preencher();
    await expect(page.getByRole('alert')).toContainText(mensagem, { timeout: 10_000 });
  }
  await toque(page, 'Categoria', 'Tênis');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: 'Tênis' })).toBeVisible();
});

async function lote(page: Page, n: number) {
  await page.goto('./#/lote');
  const fotos = await Promise.all(Array.from({ length: n }, () => fotoGerada(page)));
  await page.getByLabel('Escolher da galeria').setInputFiles(fotos);
  await expect(page.getByRole('img', { name: /do lote/ })).toHaveCount(n);
}

test('preenche o lote, uma por vez, e segue depois de uma falha isolada', async ({ page }) => {
  let ativos = 0;
  let maximo = 0;
  const pedidos = await simular(page, async (r, n) => {
    maximo = Math.max(maximo, ++ativos);
    await new Promise((ok) => setTimeout(ok, 100));
    ativos--;
    return n === 2 ? geracao(r, 'x') : geracao(r);
  });
  await cadastrarChave(page);
  await lote(page, 3);
  await page.getByRole('button', { name: 'Preencher todas com IA (3)' }).click();
  await expect(page.getByText('2 de 3 preenchidas.')).toBeVisible();
  expect(pedidos).toHaveLength(3);
  expect(maximo).toBe(1);
  await expect(page.getByRole('button', { name: 'Preencher todas com IA (1)' })).toBeVisible();
});

test('cancela o lote e não envia mais nada', async ({ page }) => {
  const pedidos = await simular(page, () => new Promise(() => {}));
  await cadastrarChave(page);
  await lote(page, 3);
  await page.getByRole('button', { name: /Preencher todas/ }).click();
  await expect(page.getByText('Preenchendo 1 de 3')).toBeVisible();
  await expect.poll(() => pedidos.length).toBe(1);
  await page.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.getByText('Cancelado. 0 de 3 preenchidas.')).toBeVisible();
  expect(pedidos).toHaveLength(1);
});
