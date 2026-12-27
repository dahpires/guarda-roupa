import { expect, test, type Page } from '@playwright/test';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { readFile } from 'node:fs/promises';
import { adicionarFoto, toque } from './apoio';

test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

let erros: string[];
test.beforeEach(async ({ page }) => {
  erros = [];
  page.on('pageerror', (e) => erros.push(e.message));
  page.on('console', (m) => m.type() === 'error' && erros.push(m.text()));
  await page.goto('./#/medidas');
});
test.afterEach(() => expect(erros).toEqual([]));

const secao = (page: Page, nome: string) => page.getByRole('region', { name: nome, exact: true });

async function preencher(page: Page) {
  const corpo = secao(page, 'Corpo');
  await corpo.getByLabel('Peito').fill('42,5');
  await corpo.getByLabel('Data').fill('2026-01-10');
  await page.getByRole('button', { name: 'Salvar medidas' }).click();
  await expect(corpo.getByRole('listitem')).toHaveCount(1);

  const ref = secao(page, 'Peças de referência');
  await ref.getByLabel('Nome da peça').fill('Jeans preto');
  await toque(page, 'Tipo', 'Baixo');
  await ref.getByLabel('Cintura').fill('41,5');
  await ref.getByRole('button', { name: 'Adicionar referência' }).click();
  await expect(ref.getByRole('listitem')).toContainText('cintura 41,5');

  const marca = secao(page, 'Tamanho por marca');
  await marca.getByLabel('Marca').fill('Exemplo');
  await marca.getByRole('button', { name: 'Calça', exact: true }).click();
  await marca.getByLabel('Tamanho').fill('40');
  await marca.getByRole('button', { name: 'Adicionar tamanho' }).click();
  await expect(marca.getByRole('listitem')).toContainText('Exemplo, Calça: 40');
}

test('aceita vírgula, mantém o histórico e copia o texto', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Copiar medidas' })).toBeDisabled();
  const corpo = secao(page, 'Corpo');
  await corpo.getByLabel('Peito').fill('quarenta');
  await page.getByRole('button', { name: 'Salvar medidas' }).click();
  await expect(corpo.getByRole('alert')).toContainText('Confira: Peito');
  await preencher(page);

  await corpo.getByLabel('Peito').fill('43');
  await corpo.getByLabel('Data').fill('2026-03-05');
  await page.getByRole('button', { name: 'Salvar medidas' }).click();
  await expect(corpo.getByRole('listitem')).toHaveText([/05\/03\/2026.*peito 43/, /10\/01\/2026.*peito 42,5/]);

  await page.reload();
  await expect(corpo.getByLabel('Peito')).toHaveValue('43');
  await page.getByRole('button', { name: 'Copiar medidas' }).click();
  await expect(page.getByText('Medidas copiadas.')).toBeVisible();
  const texto = await page.evaluate(() => navigator.clipboard.readText());
  expect(texto).toContain('Corpo (cm), em 05/03/2026\nPeito: 43');
  expect(texto).toContain('Jeans preto (baixo): cintura 41,5.');
  expect(texto).toContain('Exemplo, calça: 40');

  page.once('dialog', (d) => d.accept());
  await corpo.getByRole('button', { name: 'Excluir medidas de 05/03/2026' }).click();
  await expect(corpo.getByRole('listitem')).toHaveCount(1);
});

test('as medidas entram no backup, e um backup antigo ainda restaura', async ({ page }) => {
  await preencher(page);
  await page.goto('./#/');
  await adicionarFoto(page);
  await page.goto('./#/ajustes');
  await page.getByRole('button', { name: 'Exportar backup' }).click();
  const espera = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Baixar' }).click();
  const zip = await readFile(await (await espera).path());

  const restaurar = async (buffer: Buffer) => {
    await page.goto('./#/ajustes');
    await page.reload();
    await page.getByLabel('Restaurar backup').setInputFiles({ name: 'b.zip', mimeType: 'application/zip', buffer });
  };
  const confirmar = async () => {
    await page.getByRole('button', { name: 'Substituir tudo' }).click();
    await expect(page.getByText('Backup restaurado.')).toBeVisible();
    await page.goto('./#/medidas');
  };

  const entradas = unzipSync(zip);
  const dados = JSON.parse(strFromU8(entradas['dados.json']!));
  delete dados.medidas;
  delete dados.referencias;
  delete dados.tamanhos;
  await restaurar(Buffer.from(zipSync({ ...entradas, 'dados.json': strToU8(JSON.stringify(dados)) })));
  await expect(page.getByText('as medidas atuais serão apagadas')).toBeVisible();
  await confirmar();
  await expect(page.getByRole('listitem')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Copiar medidas' })).toBeDisabled();

  await restaurar(zip);
  await expect(page.getByText('Medidas: 1 registro do corpo, 1 peça de referência e 1 tamanho por marca.')).toBeVisible();
  await confirmar();
  await expect(page.getByRole('listitem')).toHaveCount(3);
  await expect(secao(page, 'Corpo').getByLabel('Peito')).toHaveValue('42,5');
});
