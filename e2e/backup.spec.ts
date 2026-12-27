import { expect, test, type Page } from '@playwright/test';
import { strFromU8, unzipSync, zipSync } from 'fflate';
import { readFile } from 'node:fs/promises';
import { adicionarFoto, contador, fotoGerada, toque } from './apoio';

let erros: string[];
test.beforeEach(async ({ page }) => {
  erros = [];
  page.on('pageerror', (e) => erros.push(e.message));
  page.on('console', (m) => m.type() === 'error' && erros.push(m.text()));
  await page.goto('./');
});
test.afterEach(() => expect(erros).toEqual([]));

/** Tudo o que está no banco, com as fotos em base64, para comparar antes e depois. */
const retrato = (page: Page) =>
  page.evaluate(async () => {
    const banco = await new Promise<IDBDatabase>((ok) => {
      const p = indexedDB.open('guarda-roupa-v1');
      p.onsuccess = () => ok(p.result);
    });
    const ler = (tabela: string) =>
      new Promise<any[]>((ok) => {
        const p = banco.transaction(tabela).objectStore(tabela).getAll();
        p.onsuccess = () => ok(p.result);
      });
    const base64 = async (b: Blob) => btoa(String.fromCharCode(...new Uint8Array(await b.arrayBuffer())));
    const [pecas, imagens, config] = [await ler('pecas'), await ler('imagens'), await ler('config')];
    banco.close();
    return {
      pecas,
      chave: config[0]?.chaveGemini as string | undefined,
      imagens: await Promise.all(
        imagens.map(async (i) => ({ ...i, blob: await base64(i.blob), miniatura: await base64(i.miniatura) })),
      ),
    };
  });

const gravarChave = (page: Page, chave: string) =>
  page.evaluate(async (chave) => {
    const banco = await new Promise<IDBDatabase>((ok) => {
      const p = indexedDB.open('guarda-roupa-v1');
      p.onsuccess = () => ok(p.result);
    });
    const t = banco.transaction('config', 'readwrite');
    const p = t.objectStore('config').get('config');
    p.onsuccess = () => t.objectStore('config').put({ ...p.result, chaveGemini: chave }, 'config');
    await new Promise((ok) => (t.oncomplete = ok));
    banco.close();
  }, chave);

async function cadastrar(page: Page) {
  await page.goto('./#/');
  await adicionarFoto(page);
  await page.getByLabel('Verso: galeria').setInputFiles(await fotoGerada(page, '#c8282d'));
  await expect(page.getByRole('img', { name: 'Verso' })).toBeVisible();
  await toque(page, 'Categoria', 'Calça');
  await page.getByLabel('Notas').fill('com acentuação: ção');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: 'Calça' })).toBeVisible();
}

async function exportar(page: Page) {
  await page.goto('./#/ajustes');
  await page.getByRole('button', { name: 'Exportar backup' }).click();
  const espera = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Baixar' }).click();
  const download = await espera;
  expect(download.suggestedFilename()).toMatch(/^guarda-roupa-\d{4}-\d{2}-\d{2}\.zip$/);
  return readFile(await download.path());
}

const restaurar = (page: Page, buffer: Buffer) =>
  page.getByLabel('Restaurar backup').setInputFiles({ name: 'b.zip', mimeType: 'application/zip', buffer });

async function limpar(page: Page) {
  await page.goto('./#/looks');
  await page.evaluate(async () => {
    const banco = await new Promise<IDBDatabase>((ok) => {
      const p = indexedDB.open('guarda-roupa-v1');
      p.onsuccess = () => ok(p.result);
    });
    const t = banco.transaction(['pecas', 'imagens', 'config'], 'readwrite');
    for (const nome of ['pecas', 'imagens', 'config']) t.objectStore(nome).clear();
    await new Promise((ok) => (t.oncomplete = ok));
    banco.close();
  });
  await page.goto('./#/ajustes');
}

test('exporta, limpa e restaura tudo igual, sem levar a chave', async ({ page }) => {
  await cadastrar(page);
  await gravarChave(page, 'CHAVE-FALSA-DE-TESTE');
  const antes = await retrato(page);
  const zip = await exportar(page);
  await expect(page.getByText(/Último backup: /)).toBeVisible();

  const entradas = unzipSync(zip);
  expect(Object.keys(entradas).filter((n) => n.startsWith('imagens/'))).toHaveLength(4);
  for (const bytes of Object.values(entradas)) expect(strFromU8(bytes, true)).not.toContain('CHAVE-FALSA');
  expect(zip.toString('latin1')).not.toContain('CHAVE-FALSA');
  expect(JSON.parse(strFromU8(entradas['dados.json']!)).versao).toBe(1);

  await limpar(page);
  await gravarChave(page, 'CHAVE-DESTE-APARELHO');
  await restaurar(page, zip);
  await expect(page.getByRole('region', { name: 'Resumo do backup' })).toContainText('1 peça (0 rascunhos, 0 arquivadas), 2 fotos');
  expect((await retrato(page)).pecas).toEqual([]); // nada muda antes de confirmar
  await page.getByRole('button', { name: 'Substituir tudo' }).click();
  await expect(page.getByText('Backup restaurado.')).toBeVisible();
  expect(await retrato(page)).toEqual({ ...antes, chave: 'CHAVE-DESTE-APARELHO' });
});

test('arquivo corrompido não altera os dados atuais', async ({ page }) => {
  await cadastrar(page);
  const zip = await exportar(page);
  const antes = await retrato(page);

  const trocada = unzipSync(zip);
  const nome = Object.keys(trocada).find((n) => n.startsWith('imagens/'))!;
  trocada[nome]![100]! ^= 0xff; // um byte estragado dentro de uma foto
  const semFoto = unzipSync(zip);
  delete semFoto[nome];
  const ruins = [
    zip.subarray(0, zip.length / 2),
    Buffer.from('não é um zip'),
    Buffer.from(zipSync(trocada)),
    Buffer.from(zipSync(semFoto)),
    Buffer.from(zipSync({ 'outro.txt': new Uint8Array([1]) })),
  ];
  for (const ruim of ruins) {
    await page.reload();
    await restaurar(page, ruim);
    await expect(page.getByRole('alert')).toContainText('corrompido');
    await expect(page.getByRole('button', { name: 'Substituir tudo' })).toHaveCount(0);
    expect(await retrato(page)).toEqual(antes);
  }
});

test('lembra do backup após 10 alterações e permite adiar', async ({ page }) => {
  const lembrete = page.getByRole('region', { name: 'Lembrete de backup' });
  await page.goto('./#/lote');
  const fotos = await Promise.all(Array.from({ length: 9 }, () => fotoGerada(page)));
  await page.getByLabel('Escolher da galeria').setInputFiles(fotos);
  await expect(page.getByRole('img', { name: /do lote/ })).toHaveCount(9);
  await page.goto('./#/');
  await expect(contador(page)).toHaveText('0 peças');
  await expect(lembrete).toHaveCount(0);

  await adicionarFoto(page);
  await page.getByRole('link', { name: '‹ Catálogo' }).click();
  await expect(lembrete).toBeVisible();
  await page.getByRole('button', { name: 'Adiar 3 dias' }).click();
  await expect(lembrete).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('link', { name: '10 peças para completar' })).toBeVisible();
  await expect(lembrete).toHaveCount(0);
});

test('compartilha quando o navegador aceita e avisa quando recusa', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.canShare = () => true;
    navigator.share = async (d) => {
      if (localStorage.getItem('recusar')) throw new DOMException('x', 'NotAllowedError');
      document.title = d!.files![0]!.name;
    };
  });
  await page.goto('./#/ajustes');
  await page.reload();
  await page.getByRole('button', { name: 'Exportar backup' }).click();
  await page.evaluate(() => localStorage.setItem('recusar', '1'));
  await page.getByRole('button', { name: 'Compartilhar' }).click();
  await expect(page.getByRole('alert')).toContainText('Use "Baixar"');
  await expect(page.getByText('Nenhum backup feito ainda.')).toBeVisible();
  await page.evaluate(() => localStorage.removeItem('recusar'));
  await page.getByRole('button', { name: 'Compartilhar' }).click();
  await expect(page.getByText(/Último backup: /)).toBeVisible();
  await expect(page).toHaveTitle(/^guarda-roupa-.*\.zip$/);
});
