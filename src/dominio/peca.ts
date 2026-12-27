import type { CorDaFoto } from './cor';
import { CLIMAS, TEM_MANGA } from './opcoes';
import type { Categoria, Clima, Cor, Peca } from './tipos';

const PADROES: Record<Categoria, Pick<Peca, 'formalidade' | 'climas'>> = {
  camiseta: { formalidade: 1, climas: ['quente', 'ameno', 'frio'] },
  camisa: { formalidade: 3, climas: ['quente', 'ameno', 'frio'] },
  casaco: { formalidade: 2, climas: ['ameno', 'frio'] },
  calca: { formalidade: 2, climas: ['ameno', 'frio'] },
  bermuda: { formalidade: 1, climas: ['quente', 'ameno'] },
  tenis: { formalidade: 1, climas: ['quente', 'ameno', 'frio'] },
};

export function novoRascunho(id: string, fotoFrenteId: string, agora: string): Peca {
  return {
    id,
    status: 'rascunho',
    fotoFrenteId,
    coresSecundarias: [],
    estampa: 'lisa',
    formalidade: 1,
    climas: ['quente', 'ameno', 'frio'],
    camposEditados: [],
    criadaEm: agora,
    atualizadaEm: agora,
  };
}

export function aplicarCategoria(peca: Peca, categoria: Categoria): Peca {
  const nova: Peca = { ...peca, categoria };
  const padrao = PADROES[categoria];
  if (!peca.camposEditados.includes('formalidade')) nova.formalidade = padrao.formalidade;
  if (!peca.camposEditados.includes('climas')) nova.climas = [...padrao.climas];
  if (!TEM_MANGA.includes(categoria)) delete nova.manga;
  return nova;
}

export function definirCorPrincipal(peca: Peca, cor: Cor): Peca {
  return { ...peca, corPrincipal: cor, coresSecundarias: peca.coresSecundarias.filter((c) => c !== cor) };
}

/** Guarda o tom da foto. A cor só é sugerida em rascunho e se não foi escolhida à mão. */
export function sugerirCor(peca: Peca, { corHex, cor }: CorDaFoto): Peca {
  const nova = { ...peca, corHex };
  const podeSugerir = peca.status === 'rascunho' && !peca.camposEditados.includes('corPrincipal');
  return podeSugerir ? definirCorPrincipal(nova, cor) : nova;
}

export function alternarSecundaria(atuais: Cor[], cor: Cor, principal?: Cor): Cor[] {
  if (atuais.includes(cor)) return atuais.filter((c) => c !== cor);
  return cor === principal || atuais.length >= 3 ? atuais : [...atuais, cor];
}

export function alternarClima(atuais: Clima[], clima: Clima): Clima[] {
  const novos = CLIMAS.map((c) => c.id).filter((c) => (c === clima) !== atuais.includes(c));
  return novos.length ? novos : atuais;
}

export function faltaParaAtivar(peca: Peca): string[] {
  return [
    !peca.categoria && 'categoria',
    !peca.corPrincipal && 'cor principal',
    !peca.climas.length && 'clima',
  ].filter((f): f is string => !!f);
}
