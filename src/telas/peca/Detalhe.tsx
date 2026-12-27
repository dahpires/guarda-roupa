import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { FotoPeca } from '../../componentes/FotoPeca';
import { banco } from '../../dados/banco';
import { arquivar, excluirPeca } from '../../dados/pecas';
import { CATEGORIAS, CLIMAS, CORES, ESTAMPAS, FORMALIDADES, MANGAS, nomeDe } from '../../dominio/opcoes';

export function Detalhe({ id }: { id: string }) {
  const peca = useLiveQuery(async () => (await banco.pecas.get(id)) ?? null, [id]);
  const looks = useLiveQuery(
    () => banco.looks.filter((l) => [l.cimaId, l.casacoId, l.baixoId, l.tenisId].includes(id)).toArray(),
    [id],
  );
  const [verso, setVerso] = useState(false);
  const [ampliada, setAmpliada] = useState(false);
  const [zoom, setZoom] = useState(false);

  if (peca === null) return <p>Peça não encontrada. <a href="#/">Voltar ao catálogo</a></p>;
  if (!peca) return null;

  const foto = verso && peca.fotoVersoId ? peca.fotoVersoId : peca.fotoFrenteId;
  const lado = verso && peca.fotoVersoId ? 'Verso' : 'Frente';
  const dados: [string, string | undefined][] = [
    ['Cor principal', nomeDe(CORES, peca.corPrincipal)],
    ['Cores secundárias', peca.coresSecundarias.map((c) => nomeDe(CORES, c)).join(', ')],
    ['Estampa', nomeDe(ESTAMPAS, peca.estampa)],
    ['Clima', peca.climas.map((c) => nomeDe(CLIMAS, c)).join(', ')],
    ['Formalidade', nomeDe(FORMALIDADES, peca.formalidade)],
    ['Manga', nomeDe(MANGAS, peca.manga)],
    ['Marca', peca.marca],
    ['Tamanho', peca.tamanho],
    ['Notas', peca.notas],
  ];

  async function excluir() {
    if (!window.confirm('Excluir de vez esta peça? As fotos e os looks com ela também serão apagados.')) return;
    await excluirPeca(id);
    window.location.replace('#/');
  }

  return (
    <>
      <a className="voltar" href="#/">‹ Catálogo</a>
      <h1>{nomeDe(CATEGORIAS, peca.categoria) ?? 'Rascunho'}</h1>
      {peca.status === 'arquivada' && <p>Peça arquivada.</p>}
      <button type="button" className="foto-grande" aria-label="Ampliar foto" onClick={() => setAmpliada(true)}>
        <FotoPeca inteira id={foto} alt={`${lado} da peça`} />
      </button>
      {peca.fotoVersoId && (
        <div className="acoes">
          <button type="button" aria-pressed={!verso} onClick={() => setVerso(false)}>Frente</button>
          <button type="button" aria-pressed={verso} onClick={() => setVerso(true)}>Verso</button>
        </div>
      )}
      <dl>
        {dados.filter(([, v]) => v).map(([nome, valor]) => (
          <div key={nome}><dt>{nome}</dt><dd>{valor}</dd></div>
        ))}
      </dl>
      {!!looks?.length && (
        <>
          <h2>Looks com esta peça</h2>
          <ul>{looks.map((l) => <li key={l.id}>{l.nome ?? 'Look sem nome'}</li>)}</ul>
        </>
      )}
      <div className="acoes">
        {peca.status === 'ativa' && <a className="botao principal" href={`#/montar/${id}`}>Montar look com esta peça</a>}
        <a className="botao" href={`#/peca/${id}/editar`}>Editar</a>
        {peca.status !== 'rascunho' && (
          <button type="button" onClick={() => void arquivar(id, peca.status === 'ativa')}>
            {peca.status === 'ativa' ? 'Arquivar' : 'Desarquivar'}
          </button>
        )}
        <button type="button" className="perigo" onClick={() => void excluir()}>Excluir</button>
      </div>

      {ampliada && (
        <div className="ampliada" role="dialog" aria-label="Foto ampliada">
          <div className={zoom ? 'zoom' : undefined} onClick={() => setZoom(!zoom)}>
            <FotoPeca inteira id={foto} alt={`${lado} ampliado`} />
          </div>
          <button type="button" onClick={() => { setAmpliada(false); setZoom(false); }}>Fechar</button>
        </div>
      )}
    </>
  );
}
