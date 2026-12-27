export type TipoErro =
  | 'sem-internet' | 'chave' | 'cobranca' | 'limite' | 'recusado' | 'resposta'
  | 'modelo' | 'servidor' | 'demora' | 'sem-chave' | 'regiao';

const MENSAGENS: Record<TipoErro, string> = {
  'sem-internet': 'Sem internet. Preencha à mão ou tente de novo quando conectar.',
  'sem-chave': 'Cadastre sua chave do Gemini em Ajustes para usar a IA.',
  chave: 'Chave inválida ou sem permissão. Confira a chave em Ajustes.',
  cobranca: 'Cobrança inativa ou sem créditos no projeto da chave. Verifique no Google AI Studio.',
  limite: 'Limite de uso do Gemini atingido. Espere um pouco e tente de novo.',
  recusado: 'O Gemini recusou analisar estas fotos. Preencha à mão ou troque a foto.',
  resposta: 'O Gemini deu uma resposta inválida. Tente de novo ou preencha à mão.',
  modelo: 'O modelo escolhido não está disponível. Escolha outro em Ajustes.',
  servidor: 'O Gemini está indisponível no momento. Tente mais tarde.',
  demora: 'O Gemini demorou demais para responder. Tente de novo.',
  regiao: 'O Gemini não está disponível para a sua localização.',
};

/** Erros que se repetiriam em todas as peças: interrompem o "Preencher todas". */
const FATAIS: TipoErro[] = ['sem-internet', 'sem-chave', 'chave', 'cobranca', 'limite', 'modelo', 'regiao'];

export class ErroGemini extends Error {
  constructor(readonly tipo: TipoErro) {
    super(MENSAGENS[tipo]);
  }
  get fatal() {
    return FATAIS.includes(this.tipo);
  }
}

interface CorpoDeErro {
  error?: { status?: string; message?: string; details?: { reason?: string }[] };
}

export function classificar(status: number, corpo: unknown): ErroGemini {
  const e = (corpo as CorpoDeErro | undefined)?.error;
  const motivos = e?.details?.map((d) => d.reason ?? '').join(' ') ?? '';
  const mensagem = e?.message ?? '';
  const tipo = ((): TipoErro => {
    if (status === 402) return 'cobranca';
    if (status === 429) return 'limite';
    if (status === 404) return 'modelo';
    if (status >= 500) return 'servidor';
    if (/API_KEY/.test(motivos) || status === 401) return 'chave';
    if (/location/i.test(mensagem)) return 'regiao';
    if (e?.status === 'FAILED_PRECONDITION') return 'cobranca';
    if (status === 403) return /billing|payment|verification|BILLING/i.test(`${mensagem} ${motivos}`) ? 'cobranca' : 'chave';
    return 'resposta';
  })();
  return new ErroGemini(tipo);
}
