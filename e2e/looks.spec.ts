import { expect, test, type Page } from '@playwright/test';
import { fotoGerada, toque } from './apoio';

let erros: string[];
test.beforeEach(async ({ page }) => {
  erros = [];
  page.on('pageerror', (e) => erros.push(e.message));
  page.on('console', (m) => m.type() === 'error' && erros.push(m.text()));
  await page.goto('./');
});
test.afterEach(() => expect(erros).toEqual([]));

async function cadastrar(page: Page, hex: string, categoria: string, cor: string) {
  await page.goto('./#/nova');
  await page.getByLabel('Escolher da galeria').setInputFiles(await fotoGerada(page, hex));
  await toque(page, 'Categoria', categoria);
  await toque(page, 'Cor principal', cor);
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: categoria })).toBeVisible();
}

async function guardaRoupa(page: Page) {
  await cadastrar(page, '#eeeeee', 'Camiseta', 'Branco');
  await cadastrar(page, '#222222', 'Camiseta', 'Preto');
  await cadastrar(page, '#3b6ba5', 'Calça', 'Azul');
  await cadastrar(page, '#d2be9c', 'Bermuda', 'Bege');
  await cadastrar(page, '#ffffff', 'Tênis', 'Branco');
  await cadastrar(page, '#000000', 'Tênis', 'Preto');
  await cadastrar(page, '#1f2a44', 'Casaco', 'Marinho');
}

const espaco = (page: Page, nome: string) => page.getByRole('region', { name: nome, exact: true });
const peca = (page: Page, nome: string) => espaco(page, nome).getByRole('img').getAttribute('alt');
const botao = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

test('monta a partir de uma peça, que nunca é trocada enquanto travada', async ({ page }) => {
  await guardaRoupa(page);
  await page.goto('./#/');
  await page.getByRole('img', { name: 'Camiseta, Preto' }).click();
  await page.getByRole('link', { name: 'Montar look com esta peça' }).click();

  await expect(botao(page, 'Travar: Cima')).toHaveAttribute('aria-pressed', 'true');
  await expect(botao(page, 'Próxima peça: Cima')).toBeDisabled();
  await expect(page.getByRole('status')).toContainText(/Nota \d+ · /);
  for (let i = 0; i < 6; i++) {
    const antes = await peca(page, 'Baixo') + '|' + await peca(page, 'Tênis');
    await botao(page, 'Outra sugestão').click();
    await expect.poll(async () => await peca(page, 'Baixo') + '|' + await peca(page, 'Tênis')).not.toBe(antes);
    expect(await peca(page, 'Cima')).toBe('Camiseta, Preto');
  }
  await toque(page, 'Clima', 'Frio');
  await expect(espaco(page, 'Casaco').getByRole('img')).toBeVisible();
  expect(await peca(page, 'Cima')).toBe('Camiseta, Preto');
  await toque(page, 'Clima', 'Quente');
  await expect(page.getByText('Sem casaco no calor.')).toBeVisible();

  await toque(page, 'Clima', 'Qualquer');
  await botao(page, 'Adicionar casaco').click();
  await expect(espaco(page, 'Casaco').getByRole('img')).toBeVisible();
  await botao(page, 'Remover casaco').click();
  await expect(botao(page, 'Adicionar casaco')).toBeVisible();

  const baixo = await peca(page, 'Baixo');
  await botao(page, 'Próxima peça: Baixo').click();
  await expect.poll(() => peca(page, 'Baixo')).not.toBe(baixo);
  await botao(page, 'Peça anterior: Baixo').click();
  await expect.poll(() => peca(page, 'Baixo')).toBe(baixo);
});

test('bloqueia um par, que some das sugestões, e desbloqueia em Ajustes', async ({ page }) => {
  await guardaRoupa(page);
  await page.goto('./#/montar');
  const par = [await peca(page, 'Cima'), await peca(page, 'Baixo')];
  await botao(page, 'Não combina').click();
  const painel = page.getByRole('region', { name: 'Bloquear par' });
  for (const nome of par) await painel.getByRole('button', { name: nome! }).click();
  await painel.getByRole('button', { name: 'Bloquear par' }).click();
  await expect(painel).toHaveCount(0);

  for (let i = 0; i < 12; i++) {
    expect([await peca(page, 'Cima'), await peca(page, 'Baixo')]).not.toEqual(par);
    await botao(page, 'Outra sugestão').click();
  }

  await page.goto('./#/ajustes');
  await botao(page, 'Desbloquear').click();
  await expect(page.getByText('Nenhum par bloqueado.')).toBeVisible();
});

test('salva, renomeia, avisa de peça arquivada e exclui um look', async ({ page }) => {
  await guardaRoupa(page);
  await page.goto('./#/looks');
  await page.getByRole('link', { name: 'Novo look' }).click();
  await botao(page, 'Gostei').click();
  await expect(botao(page, 'Gostei')).toHaveAttribute('aria-pressed', 'true');
  await botao(page, 'Salvar').click();
  await expect(botao(page, 'Look salvo')).toBeDisabled();

  await page.goto('./#/looks');
  await expect(page.getByRole('region', { name: 'Look 1' }).getByRole('img')).toHaveCount(3);
  page.once('dialog', (d) => d.accept('Passeio'));
  await botao(page, 'Renomear').click();
  const look = page.getByRole('region', { name: 'Passeio' });
  await expect(look).toBeVisible();

  await look.getByRole('link').first().click();
  await botao(page, 'Arquivar').click();
  await page.goto('./#/looks');
  await expect(page.getByText('Este look tem peça arquivada.')).toBeVisible();
  page.once('dialog', (d) => d.accept());
  await botao(page, 'Excluir').click();
  await expect(page.getByText('Nenhum look salvo ainda.')).toBeVisible();
});

test('explica o que falta cadastrar', async ({ page }) => {
  await cadastrar(page, '#eeeeee', 'Camiseta', 'Branco');
  await page.goto('./#/montar');
  await expect(page.getByRole('status')).toHaveText('Para montar um look, cadastre uma calça ou bermuda e um tênis.');
});
