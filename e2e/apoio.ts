import { expect, type Page } from '@playwright/test';

/** Gera um JPEG 2000x1000 com EXIF "girar 90°", sem usar fotos reais. */
export async function fotoGerada(pagina: Page, cor = '#3b6ba5') {
  const base64 = await pagina.evaluate((cor) => {
    const tela = document.createElement('canvas');
    tela.width = 2000;
    tela.height = 1000;
    const ctx = tela.getContext('2d')!;
    ctx.fillStyle = cor;
    ctx.fillRect(0, 0, 2000, 1000);
    return tela.toDataURL('image/jpeg').split(',')[1]!;
  }, cor);
  const jpeg = Buffer.from(base64, 'base64');
  const exif = Buffer.from(
    'ffe100224578696600004d4d002a000000080001011200030000000100060000' + '00000000',
    'hex',
  );
  return {
    name: 'foto.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.concat([jpeg.subarray(0, 2), exif, jpeg.subarray(2)]),
  };
}

/** Cadastra um rascunho pela tela "Nova peça" e termina na ficha dele. */
export async function adicionarFoto(pagina: Page) {
  const arquivo = await fotoGerada(pagina);
  await pagina.getByRole('button', { name: 'Adicionar peça' }).click();
  await pagina.getByRole('link', { name: 'Uma peça' }).click();
  await pagina.getByLabel('Escolher da galeria').setInputFiles(arquivo);
  await expect(pagina.getByRole('heading', { name: 'Completar peça' })).toBeVisible();
}

/** A foto da frente na ficha aberta. */
export const fotos = (pagina: Page) => pagina.getByRole('img', { name: 'Frente' });

export const toque = (pagina: Page, grupo: string, nome: string) =>
  pagina.getByRole('group', { name: grupo, exact: true }).getByRole('button', { name: nome, exact: true }).click();

export const contador = (pagina: Page) => pagina.getByRole('status');
