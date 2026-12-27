import { describe, expect, it } from 'vitest';
import { analisarCor, coresDoAlcance, corMaisProxima } from './cor';

describe('corMaisProxima (casos da seção 6.3)', () => {
  it.each([
    ['#2B3A67', 'marinho'],
    ['#5B7FA8', 'azul'],
    ['#BFD9F2', 'azul-claro'],
    ['#2A2A2A', 'preto'],
    ['#B5B5B5', 'cinza'],
    ['#FFFFFF', 'branco'],
    ['#4B5320', 'verde-militar'],
    ['#7B1E3A', 'vinho'],
  ])('%s é %s', (hex, cor) => expect(corMaisProxima(hex)).toBe(cor));
});

describe('coresDoAlcance', () => {
  it('soma as colunas da paleta', () => {
    expect(coresDoAlcance('azul', 'exata')).toEqual(['azul']);
    expect(coresDoAlcance('azul', 'parecida')).toEqual(['azul', 'marinho', 'azul-claro']);
    expect(coresDoAlcance('azul', 'ampla')).toEqual(['azul', 'marinho', 'azul-claro', 'roxo']);
  });
});

/** Imagem RGBA lisa com um retângulo no centro. */
function imagem(fundo: number[], peca: number[], lado: number, miolo: number) {
  const dados = new Uint8ClampedArray(lado * lado * 4);
  const margem = (lado - miolo) / 2;
  for (let y = 0; y < lado; y++) {
    for (let x = 0; x < lado; x++) {
      const dentro = x >= margem && x < lado - margem && y >= margem && y < lado - margem;
      dados.set([...(dentro ? peca : fundo), 255], (y * lado + x) * 4);
    }
  }
  return dados;
}

describe('analisarCor', () => {
  const branco = [255, 255, 255];
  const vinho = [123, 30, 58];
  it('ignora o fundo, mesmo que ele ocupe a maior parte', () => {
    expect(analisarCor(imagem(branco, vinho, 100, 50), 100, 100)).toEqual({ corHex: '#7B1E3A', cor: 'vinho' });
  });
  it('usa o centro quando quase nada difere do fundo', () => {
    expect(analisarCor(imagem(branco, branco, 100, 50), 100, 100)).toEqual({ corHex: '#FFFFFF', cor: 'branco' });
    expect(analisarCor(imagem(vinho, vinho, 100, 50), 100, 100).cor).toBe('vinho');
  });
  it('fica com o maior grupo', () => {
    const dados = imagem(branco, [43, 58, 103], 100, 80);
    for (let y = 10; y < 25; y++) for (let x = 10; x < 90; x++) dados.set([200, 40, 45, 255], (y * 100 + x) * 4);
    expect(analisarCor(dados, 100, 100).cor).toBe('marinho');
  });
});
