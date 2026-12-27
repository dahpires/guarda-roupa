import { describe, expect, it } from 'vitest';
import { dataBr, escreverNumero, lerValores, textoDasMedidas } from './medidas';

describe('lerValores', () => {
  it('aceita vírgula ou ponto e ignora campos vazios', () => {
    expect(lerValores({ peito: '42,5', cintura: ' 80.25 ', ombro: '' })).toEqual({ valores: { peito: 42.5, cintura: 80.25 }, invalidos: [] });
  });
  it.each(['abc', '4,2,5', '-3', '0', '1e3', '999'])('recusa %s', (v) => {
    expect(lerValores({ peito: v }).invalidos).toEqual(['peito']);
  });
});

it('escreve com vírgula e data brasileira', () => {
  expect(escreverNumero(42.5)).toBe('42,5');
  expect(dataBr('2026-03-05')).toBe('05/03/2026');
});

describe('textoDasMedidas', () => {
  it('usa a medida mais recente e inclui referências e tamanhos', () => {
    const texto = textoDasMedidas(
      [{ id: 'a', data: '2026-01-10', valores: { peito: 100 } }, { id: 'b', data: '2026-03-05', valores: { peito: 98.5, pe: 27 } }],
      [{ id: 'r', nome: 'Camisa azul', tipo: 'cima', valores: { ombro: 46, manga: 63.5 }, notas: 'veste bem' }],
      [{ id: 't', marca: 'Exemplo', categoria: 'camisa', tamanho: 'M' }],
    );
    expect(texto).toBe(
      [
        'Corpo (cm), em 05/03/2026',
        'Peito: 98,5',
        'Pé: 27',
        '',
        'Peças de referência (cm)',
        'Camisa azul (cima): ombro 46; manga 63,5. veste bem',
        '',
        'Tamanhos por marca',
        'Exemplo, camisa de botão: M',
      ].join('\n'),
    );
  });
  it('fica vazio sem nada cadastrado', () => expect(textoDasMedidas([], [], [])).toBe(''));
});
