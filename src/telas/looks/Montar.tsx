import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useRef, useState } from 'react';
import { nomeDaPeca } from '../../componentes/Colagem';
import { FotoPeca } from '../../componentes/FotoPeca';
import { Opcoes } from '../../componentes/Opcoes';
import { banco } from '../../dados/banco';
import { alternarGostei, bloquearPar, gostou, salvarLook } from '../../dados/looks';
import {
  alternativas, CATEGORIAS_DO_SLOT, chaveDoCombo, motivo, NOTA_MINIMA, pecasDe, pontuar,
  proximaSugestao, SLOTS, sugerir, usaCasaco, type Combo, type Slot,
} from '../../dominio/combinacao';
import { CLIMAS } from '../../dominio/opcoes';
import type { Clima, ParPreferido, Peca } from '../../dominio/tipos';

const TITULOS: Record<Slot, string> = { cima: 'Cima', casaco: 'Casaco', baixo: 'Baixo', tenis: 'Tênis' };

type Ids = Partial<Record<Slot, string>>;
const idsDe = (c: Combo): Ids => ({ cima: c.cima.id, casaco: c.casaco?.id, baixo: c.baixo.id, tenis: c.tenis.id });
const slotDe = (p: Peca) => SLOTS.find((s) => p.categoria && CATEGORIAS_DO_SLOT[s].includes(p.categoria))!;

export function Montar({ origem }: { origem?: string }) {
  const dados = useLiveQuery(async () => ({
    pecas: await banco.pecas.toArray(),
    pares: await banco.pares.toArray(),
    looks: await banco.looks.toArray(),
  }));
  if (!dados) return null;
  const peca = origem ? dados.pecas.find((p) => p.id === origem) : undefined;
  if (origem && peca?.status !== 'ativa') {
    return <p>Só peças ativas entram em looks. <a href="#/">Voltar ao catálogo</a></p>;
  }
  return <Montador {...dados} origem={peca} />;
}

interface Props {
  pecas: Peca[];
  pares: ParPreferido[];
  looks: { cimaId: string; casacoId?: string; baixoId: string; tenisId: string }[];
  origem: Peca | undefined;
}

function Montador({ pecas, pares, looks: salvos, origem }: Props) {
  const [clima, setClima] = useState<Clima>();
  const [travas, setTravas] = useState<Ids>(() => (origem ? { [slotDe(origem)]: origem.id } : {}));
  const [atual, setAtual] = useState<Ids>();
  const [querCasaco, setQuerCasaco] = useState(false);
  const [bloqueando, setBloqueando] = useState<string[]>();
  const vistas = useRef(new Set<string>());

  const ativas = useMemo(() => new Map(pecas.filter((p) => p.status === 'ativa').map((p) => [p.id, p])), [pecas]);
  const travadas = useMemo(
    () => Object.fromEntries(SLOTS.flatMap((s) => {
      const p = travas[s] ? ativas.get(travas[s]) : undefined;
      return p ? [[s, p]] : [];
    })) as Partial<Record<Slot, Peca>>,
    [travas, ativas],
  );
  const opcoes = useMemo(() => ({ clima, travadas, querCasaco, pares }), [clima, travadas, querCasaco, pares]);
  const { looks, falta } = useMemo(() => sugerir(pecas, opcoes), [pecas, opcoes]);
  const temCasaco = [...ativas.values()].some((p) => p.categoria === 'casaco');

  /** A combinação na tela continua valendo? Se não, mostra a melhor sugestão. */
  function refazer(ids: Ids | undefined): Combo | undefined {
    if (!ids) return;
    const [cima, casaco, baixo, tenis] = SLOTS.map((s) => (ids[s] ? ativas.get(ids[s]) : undefined));
    if (!cima || !baixo || !tenis || !!casaco !== (usaCasaco(opcoes) && temCasaco)) return;
    const combo: Combo = casaco ? { cima, casaco, baixo, tenis } : { cima, baixo, tenis };
    if (SLOTS.some((s) => travadas[s] && combo[s]?.id !== travadas[s].id)) return;
    const usados = pecasDe(combo).map((p) => p.id);
    const bloqueado = pares.some((p) => p.valor === 'bloqueado' && usados.includes(p.aId) && usados.includes(p.bId));
    return bloqueado ? undefined : combo;
  }
  const combo = refazer(atual) ?? looks[0]?.combo;

  const climaEscolhido = (c: Clima | 'qualquer') => {
    setClima(c === 'qualquer' ? undefined : c);
    setAtual(undefined);
    setBloqueando(undefined);
    vistas.current.clear();
  };

  const seletor = (
    <Opcoes titulo="Clima" opcoes={[{ id: 'qualquer' as const, nome: 'Qualquer' }, ...CLIMAS]}
      marcadas={[clima ?? 'qualquer']} aoTocar={climaEscolhido} />
  );

  if (!combo) {
    return (
      <>
        <h1>Montar look</h1>
        {seletor}
        <p role="status">{falta}</p>
        {Object.keys(travas).length > 0 && <button type="button" onClick={() => setTravas({})}>Destravar tudo</button>}
      </>
    );
  }

  const nota = pontuar(combo, clima, new Set(pares.filter((p) => p.valor === 'gostei').map((p) => `${p.aId}|${p.bId}`)));
  const jaSalvo = salvos.some((l) =>
    [l.cimaId, l.casacoId, l.baixoId, l.tenisId].filter(Boolean).join('+') === chaveDoCombo(combo));

  function trocar(slot: Slot, passo: 1 | -1) {
    const lista = alternativas(slot, combo!, pecas, opcoes);
    const i = lista.findIndex((p) => p.id === combo![slot]!.id);
    const nova = lista[(i + passo + lista.length) % lista.length]!;
    setAtual({ ...idsDe(combo!), [slot]: nova.id });
  }

  function travar(slot: Slot) {
    setTravas({ ...travas, [slot]: travas[slot] ? undefined : combo![slot]!.id });
    setAtual(idsDe(combo!));
  }

  function adicionarCasaco() {
    // Mantém as outras peças e entra com o casaco que dá a melhor nota.
    const melhor = alternativas('casaco', combo!, pecas, opcoes)[0];
    setQuerCasaco(true);
    setAtual({ ...idsDe(combo!), casaco: melhor?.id });
  }

  function removerCasaco() {
    setQuerCasaco(false);
    setTravas({ ...travas, casaco: undefined });
    setAtual({ ...idsDe(combo!), casaco: undefined });
  }

  async function bloquear([a, b]: string[]) {
    await bloquearPar(a!, b!);
    // Com as duas travadas não sobraria nada: solta uma, preservando a de origem.
    const travadosDoPar = SLOTS.filter((s) => travas[s] === a || travas[s] === b);
    if (travadosDoPar.length === 2) {
      const soltar = travadosDoPar.find((s) => travas[s] !== origem?.id)!;
      setTravas({ ...travas, [soltar]: undefined });
    }
    setAtual(idsDe(combo!));
    setBloqueando(undefined);
  }

  function marcarParaBloquear(id: string) {
    const marcadas = bloqueando!.includes(id) ? bloqueando!.filter((x) => x !== id) : [...bloqueando!, id];
    if (marcadas.length <= 2) setBloqueando(marcadas);
  }

  return (
    <>
      <h1>Montar look</h1>
      {seletor}
      <div className="montagem">
        {SLOTS.map((slot) => {
          const peca = combo[slot];
          return (
            <section key={slot} aria-label={TITULOS[slot]}>
              <h2>{TITULOS[slot]}</h2>
              {peca ? (
                <>
                  <div className="quadro"><FotoPeca id={peca.fotoFrenteId} alt={nomeDaPeca(peca)} /></div>
                  <div className="controles">
                    <button type="button" aria-label={`Peça anterior: ${TITULOS[slot]}`} disabled={!!travas[slot]} onClick={() => trocar(slot, -1)}>‹</button>
                    <button type="button" aria-pressed={!!travas[slot]} aria-label={`Travar: ${TITULOS[slot]}`} onClick={() => travar(slot)}>
                      {travas[slot] ? '🔒' : '🔓'}
                    </button>
                    <button type="button" aria-label={`Próxima peça: ${TITULOS[slot]}`} disabled={!!travas[slot]} onClick={() => trocar(slot, 1)}>›</button>
                  </div>
                  {slot === 'casaco' && clima !== 'frio' && (
                    <button type="button" onClick={removerCasaco}>Remover casaco</button>
                  )}
                </>
              ) : clima === 'quente' ? (
                <p>Sem casaco no calor.</p>
              ) : temCasaco ? (
                <button type="button" onClick={adicionarCasaco}>Adicionar casaco</button>
              ) : (
                <p>Nenhum casaco cadastrado.</p>
              )}
            </section>
          );
        })}
      </div>

      <p className="nota" role="status">
        <strong>Nota {nota}</strong> · {motivo(combo, clima)}
        {nota < NOTA_MINIMA && <em> · Combinação ousada</em>}
      </p>

      <div className="acoes">
        <button type="button" className="principal" disabled={looks.length < 2}
          onClick={() => {
            const proxima = proximaSugestao(looks, combo, vistas.current);
            if (proxima) setAtual(idsDe(proxima));
          }}>
          Outra sugestão
        </button>
        <button type="button" disabled={jaSalvo} onClick={() => void salvarLook(combo)}>{jaSalvo ? 'Look salvo' : 'Salvar'}</button>
        <button type="button" aria-pressed={gostou(combo, pares)} onClick={() => { setAtual(idsDe(combo)); void alternarGostei(combo); }}>Gostei</button>
        <button type="button" aria-expanded={!!bloqueando} onClick={() => setBloqueando(bloqueando ? undefined : [])}>Não combina</button>
      </div>

      {bloqueando && (
        <section className="resumo" aria-label="Bloquear par">
          <p>Quais duas peças não funcionam juntas?</p>
          <div className="acoes">
            {pecasDe(combo).map((p) => (
              <button key={p.id} type="button" className="com-foto" aria-pressed={bloqueando.includes(p.id)} onClick={() => marcarParaBloquear(p.id)}>
                <FotoPeca id={p.fotoFrenteId} alt="" />
                {nomeDaPeca(p)}
              </button>
            ))}
          </div>
          <div className="acoes">
            <button type="button" className="perigo" disabled={bloqueando.length !== 2} onClick={() => void bloquear(bloqueando)}>Bloquear par</button>
            <button type="button" onClick={() => setBloqueando(undefined)}>Cancelar</button>
          </div>
        </section>
      )}
    </>
  );
}

