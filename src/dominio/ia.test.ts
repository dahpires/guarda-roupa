import { describe, expect, it } from 'vitest';
import { aplicarSugestao, escolherModelo, modelosDeTexto, validarSugestao } from './ia';
import { novoRascunho } from './peca';

const base = () => novoRascunho('p', 'f', '2026-01-01');

describe('validarSugestao', () => {
  it('aceita uma resposta completa', () => {
    const r = {
      categoria: 'camisa', corPrincipal: 'azul', corHex: '#336699', coresSecundarias: ['branco'],
      estampa: 'listrada', formalidade: 3, climas: ['ameno'], manga: 'longa', marca: ' Marca ',
    };
    expect(validarSugestao(r)).toEqual({ ...r, marca: 'Marca' });
  });
  it('ignora só o que está fora das listas', () => {
    expect(validarSugestao({ categoria: 'chapeu', corPrincipal: 'azul', formalidade: 9, climas: ['frio', 'neve'], corHex: 'azul', marca: '' }))
      .toEqual({ corPrincipal: 'azul', climas: ['frio'] });
  });
  it('devolve vazio para o que não é objeto', () => {
    for (const r of [null, 'x', 3, []]) expect(validarSugestao(r)).toEqual({});
  });
});

describe('aplicarSugestao', () => {
  it('preenche o rascunho', () => {
    const p = aplicarSugestao(base(), { categoria: 'calca', corPrincipal: 'preto', coresSecundarias: ['preto', 'cinza'], formalidade: 4, manga: 'longa' });
    expect(p).toMatchObject({ categoria: 'calca', corPrincipal: 'preto', coresSecundarias: ['cinza'], formalidade: 4, climas: ['ameno', 'frio'] });
    expect(p.manga).toBeUndefined();
    expect(p.camposEditados).toEqual([]);
  });
  it('nunca altera um campo editado à mão', () => {
    const editada = {
      ...base(), categoria: 'camisa' as const, corPrincipal: 'vinho' as const, corHex: '#6A1B2D', marca: 'Minha',
      estampa: 'xadrez' as const, camposEditados: ['categoria', 'corPrincipal', 'marca', 'estampa', 'climas'],
    };
    const p = aplicarSugestao(editada, { categoria: 'tenis', corPrincipal: 'azul', corHex: '#000000', marca: 'Outra', estampa: 'lisa', climas: ['frio'], manga: 'curta' });
    expect(p).toEqual({ ...editada, manga: 'curta' });
  });
});

const modelo = (name: string, metodos = ['generateContent']) => ({ name: `models/${name}`, supportedGenerationMethods: metodos });

describe('modelos', () => {
  const lista = modelosDeTexto([
    modelo('gemini-4-hydrogen'), modelo('gemini-3.5-flash-lite'), modelo('gemini-3.8-flash-tts'),
    modelo('gemini-3.1-flash-image'), modelo('gemini-embedding-2', ['embedContent']), modelo('gemma-4'),
  ]);
  it('lista só os que servem para a ficha', () => expect(lista).toEqual(['gemini-3.5-flash-lite', 'gemini-4-hydrogen']));
  it('mantém a escolha, se ainda existir, ou sugere um padrão', () => {
    expect(escolherModelo(lista, 'gemini-4-hydrogen')).toBe('gemini-4-hydrogen');
    expect(escolherModelo(lista, 'sumiu')).toBe('gemini-3.5-flash-lite');
    expect(escolherModelo(['gemini-9-x'], undefined)).toBe('gemini-9-x');
    expect(escolherModelo([], undefined)).toBeUndefined();
  });
});
