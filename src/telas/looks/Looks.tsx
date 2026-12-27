import { useLiveQuery } from 'dexie-react-hooks';
import { Colagem } from '../../componentes/Colagem';
import { banco } from '../../dados/banco';
import { excluirLook, renomearLook } from '../../dados/looks';
import type { Peca } from '../../dominio/tipos';

export function Looks() {
  const dados = useLiveQuery(async () => {
    const looks = await banco.looks.toArray();
    const pecas = new Map((await banco.pecas.toArray()).map((p) => [p.id, p]));
    return looks
      .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))
      .map((l) => ({
        ...l,
        pecas: [l.cimaId, l.casacoId, l.baixoId, l.tenisId]
          .map((id) => (id ? pecas.get(id) : undefined))
          .filter((p): p is Peca => !!p),
      }));
  });

  return (
    <>
      <h1>Looks</h1>
      <div className="acoes"><a className="botao principal" href="#/montar">Novo look</a></div>
      {dados?.length === 0 && <p>Nenhum look salvo ainda.</p>}
      {dados?.map((look, i) => {
        const nome = look.nome ?? `Look ${dados.length - i}`;
        return (
          <section key={look.id} className="look" aria-label={nome}>
            <h2>{nome}</h2>
            {look.pecas.some((p) => p.status === 'arquivada') && <p className="lembrete">Este look tem peça arquivada.</p>}
            <Colagem pecas={look.pecas} />
            <div className="acoes">
              <button type="button" onClick={() => {
                const novo = window.prompt('Nome do look', look.nome ?? '');
                if (novo !== null) void renomearLook(look.id, novo);
              }}>Renomear</button>
              <button type="button" className="perigo" onClick={() => {
                if (window.confirm('Excluir este look? As peças continuam no catálogo.')) void excluirLook(look.id);
              }}>Excluir</button>
            </div>
          </section>
        );
      })}
    </>
  );
}
