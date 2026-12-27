import { CATEGORIAS, CLIMAS, CORES, ESTAMPAS, MANGAS } from '../dominio/opcoes';

export const PROMPT_FICHA =
  'Analise a peça de roupa principal destas fotos (frente e, se houver, verso). Ignore fundo, cabide e pessoas. ' +
  'Responda só com o JSON do esquema, usando apenas os valores permitidos. ' +
  'Formalidade: 1 esporte, 2 casual, 3 casual arrumado, 4 social leve, 5 social. ' +
  'Informe a marca somente se estiver legível; caso contrário, omita.';

const um = (opcoes: { id: string }[]) => ({ type: 'string', enum: opcoes.map((o) => o.id) });

export const ESQUEMA_FICHA = {
  type: 'object',
  properties: {
    categoria: um(CATEGORIAS),
    corPrincipal: um(CORES),
    corHex: { type: 'string', description: 'Tom real da cor principal, no formato #RRGGBB' },
    coresSecundarias: { type: 'array', items: um(CORES), maxItems: 3 },
    estampa: um(ESTAMPAS),
    formalidade: { type: 'integer', minimum: 1, maximum: 5 },
    climas: { type: 'array', items: um(CLIMAS), minItems: 1 },
    manga: um(MANGAS),
    marca: { type: 'string' },
  },
  required: ['categoria', 'corPrincipal', 'corHex', 'coresSecundarias', 'estampa', 'formalidade', 'climas'],
};
