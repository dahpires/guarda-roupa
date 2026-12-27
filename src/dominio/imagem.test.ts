import { describe, expect, it } from 'vitest';
import { dimensionar } from './imagem';

describe('dimensionar', () => {
  it('reduz paisagem pelo maior lado', () => {
    expect(dimensionar(4000, 3000, 1200)).toEqual({ largura: 1200, altura: 900 });
  });
  it('reduz retrato pelo maior lado', () => {
    expect(dimensionar(3000, 4000, 320)).toEqual({ largura: 240, altura: 320 });
  });
  it('não amplia imagem pequena', () => {
    expect(dimensionar(800, 600, 1200)).toEqual({ largura: 800, altura: 600 });
  });
  it('nunca gera lado zero', () => {
    expect(dimensionar(5000, 1, 320)).toEqual({ largura: 320, altura: 1 });
  });
});
