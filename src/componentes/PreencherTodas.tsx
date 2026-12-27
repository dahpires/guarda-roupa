import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { banco } from '../dados/banco';
import { gravarSugestao, pedirSugestao } from '../dados/ia';
import { ErroGemini } from '../gemini/erros';

/** Preenche, um por vez, os rascunhos que ainda não têm categoria. */
export function PreencherTodas({ aoMudar }: { aoMudar: (rodando: boolean) => void }) {
  const pendentes = useLiveQuery(() =>
    banco.pecas.orderBy('criadaEm').filter((p) => p.status === 'rascunho' && !p.categoria).primaryKeys(),
  );
  const [progresso, setProgresso] = useState<{ feitas: number; total: number }>();
  const [resumo, setResumo] = useState('');
  const controle = useRef<AbortController>(null);
  // Sair da tela cancela: nada continua sendo enviado em segundo plano.
  useEffect(() => () => controle.current?.abort(), []);

  async function preencher(ids: string[]) {
    const atual = new AbortController();
    controle.current = atual;
    aoMudar(true);
    setResumo('');
    let certas = 0;
    let motivo = '';
    for (const [i, id] of ids.entries()) {
      setProgresso({ feitas: i, total: ids.length });
      try {
        const sugestao = await pedirSugestao(id, atual.signal);
        atual.signal.throwIfAborted();
        await gravarSugestao(id, sugestao);
        certas++;
      } catch (e) {
        if (atual.signal.aborted) break;
        motivo = e instanceof ErroGemini ? e.message : 'Não foi possível preencher.';
        if (e instanceof ErroGemini && e.fatal) break;
      }
    }
    setProgresso(undefined);
    aoMudar(false);
    const feito = `${certas} de ${ids.length} preenchidas.`;
    setResumo(atual.signal.aborted ? `Cancelado. ${feito}` : [feito, motivo].filter(Boolean).join(' '));
  }

  if (progresso) {
    return (
      <div className="progresso">
        <span role="status">Preenchendo {progresso.feitas + 1} de {progresso.total}… Fique nesta tela.</span>
        <progress max={progresso.total} value={progresso.feitas} />
        <button type="button" onClick={() => controle.current?.abort()}>Cancelar</button>
      </div>
    );
  }
  return (
    <>
      {!!pendentes?.length && (
        <button type="button" onClick={() => void preencher(pendentes)}>Preencher todas com IA ({pendentes.length})</button>
      )}
      {resumo && <p role="status">{resumo}</p>}
    </>
  );
}
