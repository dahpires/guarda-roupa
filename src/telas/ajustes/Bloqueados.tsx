import { useLiveQuery } from 'dexie-react-hooks';
import { Colagem } from '../../componentes/Colagem';
import { banco } from '../../dados/banco';
import { desbloquearPar } from '../../dados/looks';

export function Bloqueados() {
  const pares = useLiveQuery(async () => {
    const bloqueados = (await banco.pares.toArray()).filter((p) => p.valor === 'bloqueado');
    return Promise.all(
      bloqueados.map(async (par) => ({ par, pecas: (await banco.pecas.bulkGet([par.aId, par.bId])).flatMap((p) => p ?? []) })),
    );
  });
  return (
    <>
      <h2>Pares bloqueados</h2>
      {pares?.length === 0 && <p>Nenhum par bloqueado.</p>}
      {pares?.map(({ par, pecas }) => (
        <div key={`${par.aId}|${par.bId}`} className="bloqueado">
          <Colagem pecas={pecas} />
          <button type="button" onClick={() => void desbloquearPar(par)}>Desbloquear</button>
        </div>
      ))}
    </>
  );
}
