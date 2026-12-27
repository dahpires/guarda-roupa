import { chromium, devices, expect, test, type Page } from '@playwright/test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** Gera um JPEG 2000x1000 com EXIF "girar 90°", sem usar fotos reais. */
async function fotoGerada(pagina: Page): Promise<Buffer> {
  const base64 = await pagina.evaluate(() => {
    const tela = document.createElement('canvas');
    tela.width = 2000;
    tela.height = 1000;
    const ctx = tela.getContext('2d')!;
    ctx.fillStyle = '#3b6ba5';
    ctx.fillRect(0, 0, 2000, 1000);
    return tela.toDataURL('image/jpeg').split(',')[1]!;
  });
  const jpeg = Buffer.from(base64, 'base64');
  const exif = Buffer.from(
    'ffe100224578696600004d4d002a000000080001011200030000000100060000' + '00000000',
    'hex',
  );
  return Buffer.concat([jpeg.subarray(0, 2), exif, jpeg.subarray(2)]);
}

async function adicionarFoto(pagina: Page) {
  const buffer = await fotoGerada(pagina);
  await pagina.getByRole('button', { name: 'Adicionar foto' }).click();
  await pagina
    .getByLabel('Escolher da galeria')
    .setInputFiles({ name: 'foto.jpg', mimeType: 'image/jpeg', buffer });
}

const fotos = (pagina: Page) => pagina.getByRole('img', { name: /Foto de peça/ });

/** Espera o service worker assumir a página, com o app já em cache. */
async function prontoParaOffline(pagina: Page) {
  await pagina.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise((ok) => navigator.serviceWorker.addEventListener('controllerchange', ok, { once: true }));
    }
  });
}

test('navega pelas quatro telas', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Catálogo' })).toBeVisible();
  for (const nome of ['Looks', 'Medidas', 'Ajustes', 'Catálogo']) {
    await page.getByRole('link', { name: nome }).click();
    await expect(page.getByRole('heading', { name: nome })).toBeVisible();
  }
});

test('o navegador considera o app instalável', async ({ page }) => {
  await page.goto('./');
  await prontoParaOffline(page);
  const sessao = await page.context().newCDPSession(page);
  const manifesto = await sessao.send('Page.getAppManifest');
  expect(manifesto.url).toContain('manifest.webmanifest');
  expect(manifesto.errors).toEqual([]);
  const { installabilityErrors } = await sessao.send('Page.getInstallabilityErrors');
  // O contexto de teste é anônimo, e só por isso o Chrome acusa "in-incognito".
  expect(installabilityErrors.filter((e) => e.errorId !== 'in-incognito')).toEqual([]);
});

test('corrige a orientação, reduz e remove metadados', async ({ page }) => {
  await page.goto('./');
  await adicionarFoto(page);
  await expect(fotos(page)).toHaveCount(1);

  const salva = await page.evaluate(async () => {
    const banco = await new Promise<IDBDatabase>((ok) => {
      const pedido = indexedDB.open('guarda-roupa-v1');
      pedido.onsuccess = () => ok(pedido.result);
    });
    const imagem = await new Promise<{ blob: Blob; miniatura: Blob; largura: number; altura: number }>((ok) => {
      const pedido = banco.transaction('imagens').objectStore('imagens').getAll();
      pedido.onsuccess = () => ok(pedido.result[0]);
    });
    banco.close();
    const mini = await createImageBitmap(imagem.miniatura);
    return {
      largura: imagem.largura,
      altura: imagem.altura,
      tipo: imagem.blob.type,
      mini: [mini.width, mini.height],
      temExif: (await imagem.blob.text()).includes('Exif'),
    };
  });
  expect(salva).toEqual({ largura: 600, altura: 1200, tipo: 'image/jpeg', mini: [160, 320], temExif: false });
});

test('avisa quando o arquivo não é uma imagem', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Adicionar foto' }).click();
  await page
    .getByLabel('Escolher da galeria')
    .setInputFiles({ name: 'x.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('não é imagem') });
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(fotos(page)).toHaveCount(0);
});

test('a foto continua após fechar o app, e ele abre e salva offline', async ({ baseURL }) => {
  const pasta = await mkdtemp(join(tmpdir(), 'guarda-roupa-'));
  const abrir = () => chromium.launchPersistentContext(pasta, { ...devices['Pixel 7'], baseURL });
  try {
    let app = await abrir();
    let pagina = await app.newPage();
    await pagina.goto('./');
    await prontoParaOffline(pagina);
    await adicionarFoto(pagina);
    await expect(fotos(pagina)).toHaveCount(1);
    await app.close();

    app = await abrir();
    await app.setOffline(true);
    pagina = await app.newPage();
    await pagina.goto('./');
    await expect(fotos(pagina)).toHaveCount(1);
    await adicionarFoto(pagina);
    await expect(fotos(pagina)).toHaveCount(2);
    await app.close();
  } finally {
    await rm(pasta, { recursive: true, force: true });
  }
});
