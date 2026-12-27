import { describe, expect, it } from 'vitest';
import { rotaDoHash } from './rotas';

describe('rotaDoHash', () => {
  it('reconhece cada tela', () => {
    for (const tela of ['looks', 'medidas', 'ajustes', 'nova', 'lote', 'completar'] as const) {
      expect(rotaDoHash(`#/${tela}`)).toEqual({ tela });
    }
    expect(rotaDoHash('#/')).toEqual({ tela: 'catalogo' });
  });
  it('lê o id da peça', () => {
    expect(rotaDoHash('#/peca/abc-1')).toEqual({ tela: 'peca', id: 'abc-1' });
    expect(rotaDoHash('#/peca/abc-1/editar')).toEqual({ tela: 'editar', id: 'abc-1' });
  });
  it('cai no catálogo quando vazio ou desconhecido', () => {
    expect(rotaDoHash('')).toEqual({ tela: 'catalogo' });
    expect(rotaDoHash('#/nada')).toEqual({ tela: 'catalogo' });
    expect(rotaDoHash('#/peca/')).toEqual({ tela: 'catalogo' });
  });
});
