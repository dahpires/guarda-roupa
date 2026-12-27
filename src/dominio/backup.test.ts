import { describe, expect, it } from 'vitest';
import { deveLembrar, nomeDoArquivo, validarDados, type DadosBackup } from './backup';
import { configPadrao } from './config';
import { novoRascunho } from './peca';

const valido = (): DadosBackup => ({
  versao: 1,
  criadoEm: '2026-05-01T10:00:00.000Z',
  pecas: [{ ...novoRascunho('p1', 'i1', '2026-01-01T00:00:00.000Z'), status: 'ativa', categoria: 'calca', corPrincipal: 'azul' }],
  looks: [],
  simulacoes: [],
  pares: [],
  config: configPadrao(),
  imagens: [{ id: 'i1', largura: 10, altura: 10, sha256: 'a', sha256Miniatura: 'b' }],
});
const com = (mudar: (d: any) => void) => {
  const d = structuredClone(valido());
  mudar(d);
  return () => validarDados(d);
};

describe('validarDados', () => {
  it('aceita medidas e recusa valores que não são números', () => {
    const com5 = () => ({
      ...valido(),
      medidas: [{ id: 'm', data: '2026-01-01', valores: { peito: 42.5 } }],
      referencias: [{ id: 'r', nome: 'Camisa', tipo: 'cima' as const, valores: { ombro: 46 } }],
      tamanhos: [{ id: 't', marca: 'X', categoria: 'camisa' as const, tamanho: 'M' }],
    });
    expect(validarDados(com5())).toEqual(com5());
    const ruim = com5() as any;
    ruim.medidas[0].valores.peito = '42,5';
    expect(() => validarDados(ruim)).toThrow(/corrompido/);
    const tipo = com5() as any;
    tipo.referencias[0].tipo = 'meia';
    expect(() => validarDados(tipo)).toThrow(/corrompido/);
  });
  it('aceita um backup íntegro', () => expect(validarDados(valido())).toEqual(valido()));
  it.each<[string, (d: any) => void]>([
    ['sem lista de peças', (d) => delete d.pecas],
    ['categoria desconhecida', (d) => (d.pecas[0].categoria = 'chapeu')],
    ['peça ativa sem cor', (d) => delete d.pecas[0].corPrincipal],
    ['foto que não existe', (d) => (d.pecas[0].fotoFrenteId = 'x')],
    ['verso que não existe', (d) => (d.pecas[0].fotoVersoId = 'x')],
    ['ids repetidos', (d) => d.pecas.push(d.pecas[0])],
    ['look com peça que não existe', (d) => d.looks.push({ id: 'l', cimaId: 'x', baixoId: 'p1', tenisId: 'p1', criadoEm: 'a' })],
    ['config inválida', (d) => (d.config.limiteImagensMes = 'muito')],
    ['id de imagem com caminho', (d) => (d.imagens[0].id = '../x')],
  ])('recusa %s', (_, mudar) => expect(com(mudar)).toThrow(/corrompido/));
  it('explica quando a versão é mais nova', () => expect(com((d) => (d.versao = 2))).toThrow(/versão mais nova/));
  it('descarta a chave se ela vier no arquivo', () => {
    const d = valido() as any;
    d.config.chaveGemini = 'segredo';
    expect(validarDados(d).config).not.toHaveProperty('chaveGemini');
  });
});

describe('deveLembrar', () => {
  const agora = new Date('2026-06-20T12:00:00Z');
  const base = { alteracoes: 0, ultimoBackupEm: undefined, primeiraPecaEm: undefined, adiadoAte: undefined, agora };
  const diasAtras = (n: number) => new Date(agora.getTime() - n * 86_400_000).toISOString();

  it('não lembra sem dados', () => expect(deveLembrar(base)).toBe(false));
  it('lembra com 10 alterações', () => {
    expect(deveLembrar({ ...base, alteracoes: 9, ultimoBackupEm: diasAtras(1) })).toBe(false);
    expect(deveLembrar({ ...base, alteracoes: 10, ultimoBackupEm: diasAtras(1) })).toBe(true);
  });
  it('lembra após 14 dias só se houver alteração pendente', () => {
    expect(deveLembrar({ ...base, ultimoBackupEm: diasAtras(30) })).toBe(false);
    expect(deveLembrar({ ...base, alteracoes: 1, ultimoBackupEm: diasAtras(13) })).toBe(false);
    expect(deveLembrar({ ...base, alteracoes: 1, ultimoBackupEm: diasAtras(14) })).toBe(true);
  });
  it('sem nenhum backup, conta desde a primeira peça', () => {
    expect(deveLembrar({ ...base, primeiraPecaEm: diasAtras(13) })).toBe(false);
    expect(deveLembrar({ ...base, primeiraPecaEm: diasAtras(14) })).toBe(true);
  });
  it('respeita o adiamento', () => {
    const cheio = { ...base, alteracoes: 20 };
    expect(deveLembrar({ ...cheio, adiadoAte: diasAtras(-1) })).toBe(false);
    expect(deveLembrar({ ...cheio, adiadoAte: diasAtras(1) })).toBe(true);
  });
});

it('nomeia o arquivo pela data local', () => {
  expect(nomeDoArquivo(new Date(2026, 0, 5, 23, 0))).toBe('guarda-roupa-2026-01-05.zip');
});
