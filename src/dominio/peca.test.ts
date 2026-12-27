import { describe, expect, it } from 'vitest';
import { aplicarCategoria, faltaParaAtivar, novoRascunho, alternarClima, alternarSecundaria, definirCorPrincipal, sugerirCor } from './peca';

const base = () => novoRascunho('p1', 'f1', '2026-01-01T00:00:00.000Z');

describe('aplicarCategoria', () => {
  it('usa os padrões da categoria', () => {
    expect(aplicarCategoria(base(), 'camisa')).toMatchObject({ categoria: 'camisa', formalidade: 3, climas: ['quente', 'ameno', 'frio'] });
    expect(aplicarCategoria(base(), 'bermuda')).toMatchObject({ formalidade: 1, climas: ['quente', 'ameno'] });
  });
  it('não sobrescreve o que foi editado à mão', () => {
    const editada = { ...base(), formalidade: 5 as const, climas: ['frio' as const], camposEditados: ['formalidade', 'climas'] };
    expect(aplicarCategoria(editada, 'calca')).toMatchObject({ formalidade: 5, climas: ['frio'] });
  });
  it('remove a manga de peças que não têm', () => {
    expect(aplicarCategoria({ ...base(), manga: 'curta' }, 'calca').manga).toBeUndefined();
  });
});

describe('faltaParaAtivar', () => {
  it('pede categoria e cor', () => {
    expect(faltaParaAtivar(base())).toEqual(['categoria', 'cor principal']);
  });
  it('aceita a peça completa', () => {
    expect(faltaParaAtivar({ ...base(), categoria: 'tenis', corPrincipal: 'preto' })).toEqual([]);
  });
});

describe('cores e climas', () => {
  it('limita a 3 secundárias e ignora a principal', () => {
    let s = alternarSecundaria([], 'azul', 'azul');
    expect(s).toEqual([]);
    for (const c of ['preto', 'branco', 'cinza', 'bege'] as const) s = alternarSecundaria(s, c, 'azul');
    expect(s).toEqual(['preto', 'branco', 'cinza']);
    expect(alternarSecundaria(s, 'preto', 'azul')).toEqual(['branco', 'cinza']);
  });
  it('tira a nova principal das secundárias', () => {
    const p = definirCorPrincipal({ ...base(), coresSecundarias: ['azul', 'preto'] }, 'azul');
    expect(p).toMatchObject({ corPrincipal: 'azul', coresSecundarias: ['preto'] });
  });
  it('mantém ao menos um clima', () => {
    expect(alternarClima(['frio'], 'frio')).toEqual(['frio']);
    expect(alternarClima(['frio'], 'quente')).toEqual(['quente', 'frio']);
  });
});

describe('sugerirCor', () => {
  const analise = { corHex: '#7B1E3A', cor: 'vinho' as const };
  it('preenche o rascunho', () => {
    expect(sugerirCor(base(), analise)).toMatchObject({ corPrincipal: 'vinho', corHex: '#7B1E3A' });
  });
  it('nunca sobrescreve a cor escolhida à mão', () => {
    const editada = { ...base(), corPrincipal: 'azul' as const, camposEditados: ['corPrincipal'] };
    expect(sugerirCor(editada, analise)).toMatchObject({ corPrincipal: 'azul', corHex: '#7B1E3A' });
  });
  it('em peça já salva, só atualiza o tom', () => {
    const salva = { ...base(), status: 'ativa' as const, corPrincipal: 'azul' as const };
    expect(sugerirCor(salva, analise).corPrincipal).toBe('azul');
  });
});
