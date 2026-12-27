import { describe, expect, it } from 'vitest';
import { rotaDoHash } from './rotas';

describe('rotaDoHash', () => {
  it('reconhece cada tela', () => {
    expect(rotaDoHash('#/')).toBe('catalogo');
    expect(rotaDoHash('#/looks')).toBe('looks');
    expect(rotaDoHash('#/medidas')).toBe('medidas');
    expect(rotaDoHash('#/ajustes')).toBe('ajustes');
  });
  it('cai no catálogo quando vazio ou desconhecido', () => {
    expect(rotaDoHash('')).toBe('catalogo');
    expect(rotaDoHash('#/nada')).toBe('catalogo');
  });
});
