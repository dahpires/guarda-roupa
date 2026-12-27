import { expect, test, type Page } from '@playwright/test';
import { adicionarFoto, contador, fotoGerada, toque } from './apoio';

let erros: string[];
test.beforeEach(async ({ page }) => {
  erros = [];
  page.on('pageerror', (e) => erros.push(e.message));
  page.on('console', (m) => m.type() === 'error' && erros.push(m.text()));
  await page.goto('./');
});
test.afterEach(() => expect(erros).toEqual([]));

const contar = (page: Page, tabela: string) =>
  page.evaluate(async (tabela) => {
    const banco = await new Promise<IDBDatabase>((ok) => {
      const p = indexedDB.open('guarda-roupa-v1');
      p.onsuccess = () => ok(p.result);
    });
    const total = await new Promise<number>((ok) => {
      const p = banco.transaction(tabela).objectStore(tabela).count();
      p.onsuccess = () => ok(p.result);
    });
    banco.close();
    return total;
  }, tabela);

const lerPecas = (page: Page) =>
  page.evaluate(async () => {
    const banco = await new Promise<IDBDatabase>((ok) => {
      const p = indexedDB.open('guarda-roupa-v1');
      p.onsuccess = () => ok(p.result);
    });
    const pecas = await new Promise<unknown[]>((ok) => {
      const p = banco.transaction('pecas').objectStore('pecas').getAll();
      p.onsuccess = () => ok(p.result);
    });
    banco.close();
    return pecas;
  });

test('cadastra uma peça com frente e verso, edita, arquiva e exclui', async ({ page }) => {
  await adicionarFoto(page);
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('alert')).toHaveText('Falta preencher: categoria.');

  await page.getByLabel('Verso: galeria').setInputFiles(await fotoGerada(page, '#c8282d'));
  await expect(page.getByRole('img', { name: 'Verso' })).toBeVisible();
  await toque(page, 'Categoria', 'Camisa de botão');
  await toque(page, 'Cor principal', 'Azul');
  await toque(page, 'Cores secundárias (até 3)', 'Branco');
  await page.getByLabel('Marca').fill('Marca Teste');
  await page.getByRole('button', { name: 'Salvar' }).click();

  await expect(page.getByRole('heading', { name: 'Camisa de botão' })).toBeVisible();
  await expect(page.getByText('3 Casual arrumado')).toBeVisible();
  await page.getByRole('button', { name: 'Verso', exact: true }).click();
  await expect(page.getByRole('img', { name: 'Verso da peça' })).toBeVisible();
  await page.getByRole('button', { name: 'Ampliar foto' }).click();
  await page.getByRole('img', { name: 'Verso ampliado' }).click();
  await page.getByRole('button', { name: 'Fechar' }).click();

  await page.getByRole('link', { name: 'Editar' }).click();
  await toque(page, 'Cor principal', 'Verde');
  await page.getByRole('link', { name: '‹ Voltar sem salvar' }).click();
  await expect(page.locator('dd').first()).toHaveText('Azul');
  await page.getByRole('link', { name: 'Editar' }).click();
  await toque(page, 'Cor principal', 'Preto');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.locator('dd').first()).toHaveText('Preto');

  await page.getByRole('button', { name: 'Arquivar' }).click();
  await expect(page.getByText('Peça arquivada.')).toBeVisible();
  await page.getByRole('link', { name: '‹ Catálogo' }).click();
  await expect(contador(page)).toHaveText('0 peças');
  await page.getByRole('button', { name: 'Mais filtros' }).click();
  await toque(page, 'Situação', 'Arquivadas');
  await expect(contador(page)).toHaveText('1 peça');

  await page.locator('.grade a').click();
  page.once('dialog', (d) => d.dismiss());
  await page.getByRole('button', { name: 'Excluir' }).click();
  expect(await contar(page, 'pecas')).toBe(1);
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Excluir' }).click();
  await expect(page.getByRole('heading', { name: 'Catálogo' })).toBeVisible();
  expect(await contar(page, 'pecas')).toBe(0);
  expect(await contar(page, 'imagens')).toBe(0);
});

test('cadastra em lote, juntando o verso à peça anterior', async ({ page }) => {
  await page.goto('./#/lote');
  await page.getByLabel('Escolher da galeria').setInputFiles([
    await fotoGerada(page, '#111111'),
    await fotoGerada(page, '#222222'),
    await fotoGerada(page, '#333333'),
  ]);
  await expect(page.getByRole('img', { name: /do lote/ })).toHaveCount(3);
  await page.getByRole('link', { name: 'Completar agora' }).click();

  await expect(page.getByRole('button', { name: /É o verso da anterior/ })).toHaveCount(0);
  await toque(page, 'Categoria', 'Calça');
  await toque(page, 'Cor principal', 'Preto');
  await page.getByRole('button', { name: 'Salvar e próxima' }).click();

  await page.getByRole('button', { name: /É o verso da anterior/ }).click();
  await expect(page.getByRole('button', { name: 'Salvar', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /É o verso da anterior/ })).toHaveCount(0);
  await toque(page, 'Categoria', 'Tênis');
  await toque(page, 'Cor principal', 'Branco');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();

  await page.getByRole('link', { name: '‹ Catálogo' }).click();
  await expect(contador(page)).toHaveText('2 peças');
  expect(await contar(page, 'imagens')).toBe(3);
});

test('não oferece juntar verso fora do lote', async ({ page }) => {
  await adicionarFoto(page);
  await page.getByRole('link', { name: '‹ Catálogo' }).click();
  await adicionarFoto(page);
  await expect(page.getByRole('img', { name: 'Peça anterior' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /É o verso da anterior/ })).toHaveCount(0);
});

test('retoma um rascunho interrompido com o que já foi tocado', async ({ page }) => {
  await adicionarFoto(page);
  await toque(page, 'Categoria', 'Bermuda');
  await page.getByLabel('Notas').fill('para a praia');
  // A gravação é assíncrona: espera chegar ao banco antes de recarregar.
  await expect.poll(async () => JSON.stringify(await lerPecas(page))).toContain('para a praia');
  await page.goto('./');
  await page.reload();
  await page.getByRole('link', { name: '1 peça para completar' }).click();
  await expect(page.getByRole('heading', { name: 'Completar peça' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Bermuda' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByLabel('Notas')).toHaveValue('para a praia');
});

test('filtra 60 peças em menos de 200 ms', async ({ page }) => {
  await adicionarFoto(page);
  await toque(page, 'Categoria', 'Camiseta');
  await toque(page, 'Cor principal', 'Azul');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: 'Camiseta' })).toBeVisible();

  // Multiplica a peça e a foto direto no banco.
  await page.evaluate(async () => {
    const banco = await new Promise<IDBDatabase>((ok) => {
      const p = indexedDB.open('guarda-roupa-v1');
      p.onsuccess = () => ok(p.result);
    });
    const ler = <T,>(tabela: string) =>
      new Promise<T>((ok) => {
        const p = banco.transaction(tabela).objectStore(tabela).getAll();
        p.onsuccess = () => ok(p.result[0]);
      });
    const peca = await ler<Record<string, unknown>>('pecas');
    const imagem = await ler<Record<string, unknown>>('imagens');
    const t = banco.transaction(['pecas', 'imagens'], 'readwrite');
    for (let i = 1; i < 60; i++) {
      t.objectStore('imagens').add({ ...imagem, id: `img${i}` });
      t.objectStore('pecas').add({
        ...peca,
        id: `p${i}`,
        fotoFrenteId: `img${i}`,
        categoria: i % 2 ? 'calca' : 'camiseta',
        corPrincipal: i % 3 ? 'azul' : 'preto',
      });
    }
    await new Promise((ok) => (t.oncomplete = ok));
    banco.close();
  });
  await page.goto('./');
  await page.reload();
  await expect(page.locator('.grade img')).toHaveCount(60);

  const medir = (nome: string, esperado: number) =>
    page.evaluate(
      async ({ nome, esperado }) => {
        const botao = [...document.querySelectorAll('button')].find((b) => b.textContent === nome)!;
        const inicio = performance.now();
        botao.click();
        while (document.querySelectorAll('.grade img').length !== esperado) {
          await new Promise(requestAnimationFrame);
        }
        return performance.now() - inicio;
      },
      { nome, esperado },
    );
  expect(await medir('Calça', 30)).toBeLessThan(200);
  expect(await medir('Preto', 10)).toBeLessThan(200);
  expect(await medir('Limpar filtros', 60)).toBeLessThan(200);

  await page.getByRole('searchbox', { name: 'Buscar' }).fill('calca');
  await expect(contador(page)).toHaveText('30 peças');
});

/** Cadastra uma peça lisa sem tocar nas cores, para valer a sugestão da foto. */
async function cadastrarCor(page: Page, hex: string, sugerida: string) {
  await page.goto('./#/nova');
  await page.getByLabel('Escolher da galeria').setInputFiles(await fotoGerada(page, hex));
  const cor = page.getByRole('group', { name: 'Cor principal', exact: true });
  await expect(cor.getByRole('button', { name: sugerida, exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('Cor sugerida pela foto.')).toBeVisible();
  await toque(page, 'Categoria', 'Camiseta');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: 'Camiseta' })).toBeVisible();
}

test('sugere a cor pela foto e filtra por Exata, Parecida e Ampla', async ({ page }) => {
  await cadastrarCor(page, '#3b6ba5', 'Azul');
  await cadastrarCor(page, '#1f2a44', 'Marinho');
  await cadastrarCor(page, '#a9c8e8', 'Azul-claro');
  await cadastrarCor(page, '#6b4a9c', 'Roxo');
  await cadastrarCor(page, '#c8282d', 'Vermelho');

  await page.goto('./#/');
  await expect(page.getByRole('group', { name: 'Alcance da cor' })).toHaveCount(0);
  await toque(page, 'Cor', 'Azul');
  const nomes = () => page.locator('.grade img').evaluateAll((l) => l.map((i) => (i as HTMLImageElement).alt));
  await expect(contador(page)).toHaveText('3 peças');
  expect((await nomes())[0]).toBe('Camiseta, Azul');
  expect((await nomes()).sort()).toEqual(['Camiseta, Azul', 'Camiseta, Azul-claro', 'Camiseta, Marinho']);
  await toque(page, 'Alcance da cor', 'Exata');
  await expect(contador(page)).toHaveText('1 peça');
  await toque(page, 'Alcance da cor', 'Ampla');
  await expect(contador(page)).toHaveText('4 peças');
  await toque(page, 'Cor', 'Azul');
  await expect(contador(page)).toHaveText('5 peças');
});

test('a troca da foto atualiza a sugestão, mas não a cor escolhida à mão', async ({ page }) => {
  await adicionarFoto(page);
  const cor = (nome: string) =>
    page.getByRole('group', { name: 'Cor principal', exact: true }).getByRole('button', { name: nome, exact: true });
  await expect(cor('Azul')).toHaveAttribute('aria-pressed', 'true');
  await page.getByLabel('Frente: galeria').setInputFiles(await fotoGerada(page, '#c8282d'));
  await expect(cor('Vermelho')).toHaveAttribute('aria-pressed', 'true');
  await toque(page, 'Cor principal', 'Preto');
  await page.getByLabel('Frente: galeria').setInputFiles(await fotoGerada(page, '#3f8f4f'));
  await expect.poll(async () => JSON.stringify(await lerPecas(page))).toMatch(/"corHex":"#[34][0-9A-F]9/);
  await expect(cor('Preto')).toHaveAttribute('aria-pressed', 'true');
});

test('a ficha oferece a câmera para a frente e o verso', async ({ page }) => {
  await adicionarFoto(page);
  for (const lado of ['Frente', 'Verso']) {
    await expect(page.getByLabel(`${lado}: tirar foto`)).toHaveAttribute('capture', 'environment');
    await expect(page.getByLabel(`${lado}: galeria`)).not.toHaveAttribute('capture');
  }
  await page.getByLabel('Verso: tirar foto').setInputFiles(await fotoGerada(page, '#c8282d'));
  await expect(page.getByRole('img', { name: 'Verso' })).toBeVisible();
});
