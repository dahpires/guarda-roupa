import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { FotoPeca } from '../../componentes/FotoPeca';
import { LembreteBackup } from '../../componentes/LembreteBackup';
import { Opcoes } from '../../componentes/Opcoes';
import { banco } from '../../dados/banco';
import { ALCANCES } from '../../dominio/cor';
import { filtrar, semFiltros, temFiltro, type Filtros } from '../../dominio/filtro';
import { CATEGORIAS, CLIMAS, CORES, ESTAMPAS, FORMALIDADES, nomeDe } from '../../dominio/opcoes';

interface Props {
  filtros: Filtros;
  mudar: (f: Filtros) => void;
}

export function Catalogo({ filtros, mudar }: Props) {
  const pecas = useLiveQuery(() => banco.pecas.orderBy('criadaEm').reverse().toArray());
  const [painel, setPainel] = useState(false);
  const [menu, setMenu] = useState(false);
  if (!pecas) return <h1>Catálogo</h1>;

  const visiveis = filtrar(pecas, filtros);
  const rascunhos = pecas.filter((p) => p.status === 'rascunho').length;
  const marcas = [...new Set(pecas.flatMap((p) => p.marca?.trim() || []))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  /** Um toque aplica o filtro; outro no mesmo valor remove. */
  const alternar = <C extends keyof Filtros>(campo: C, valor: Filtros[C]) =>
    mudar({ ...filtros, [campo]: filtros[campo] === valor ? undefined : valor });

  return (
    <>
      <h1>Catálogo</h1>
      <LembreteBackup />
      {rascunhos > 0 && (
        <a className="aviso" href="#/completar">
          {rascunhos === 1 ? '1 peça para completar' : `${rascunhos} peças para completar`}
        </a>
      )}
      <input
        type="search"
        aria-label="Buscar"
        placeholder="Buscar por marca, notas ou categoria"
        value={filtros.busca}
        onChange={(e) => mudar({ ...filtros, busca: e.target.value })}
      />
      <div className="filtros">
        <Opcoes faixa semTitulo titulo="Categoria" opcoes={CATEGORIAS} marcadas={[filtros.categoria]} aoTocar={(v) => alternar('categoria', v)} />
        <Opcoes faixa semTitulo titulo="Cor" opcoes={CORES} marcadas={[filtros.cor]} aoTocar={(v) => alternar('cor', v)} />
        {filtros.cor && (
          <Opcoes faixa semTitulo titulo="Alcance da cor" opcoes={ALCANCES} marcadas={[filtros.alcance]} aoTocar={(v) => mudar({ ...filtros, alcance: v })} />
        )}
      </div>
      <div className="linha">
        <span role="status">{visiveis.length === 1 ? '1 peça' : `${visiveis.length} peças`}</span>
        {temFiltro(filtros) && (
          <button type="button" onClick={() => mudar(semFiltros)}>Limpar filtros</button>
        )}
        <button type="button" aria-expanded={painel} onClick={() => setPainel(!painel)}>Mais filtros</button>
      </div>
      {painel && (
        <div className="painel">
          <Opcoes titulo="Estampa" opcoes={ESTAMPAS} marcadas={[filtros.estampa]} aoTocar={(v) => alternar('estampa', v)} />
          <Opcoes titulo="Clima" opcoes={CLIMAS} marcadas={[filtros.clima]} aoTocar={(v) => alternar('clima', v)} />
          <Opcoes titulo="Formalidade" opcoes={FORMALIDADES} marcadas={[filtros.formalidade]} aoTocar={(v) => alternar('formalidade', v)} />
          {marcas.length > 0 && (
            <Opcoes titulo="Marca" opcoes={marcas.map((m) => ({ id: m, nome: m }))} marcadas={[filtros.marca]} aoTocar={(v) => alternar('marca', v)} />
          )}
          <Opcoes titulo="Situação" opcoes={[{ id: 'sim', nome: 'Arquivadas' }]} marcadas={[filtros.arquivadas ? 'sim' : undefined]} aoTocar={() => mudar({ ...filtros, arquivadas: !filtros.arquivadas })} />
        </div>
      )}

      {pecas.length === 0 && <p>Nenhuma peça ainda. Toque em + para cadastrar.</p>}
      <ul className="grade">
        {visiveis.map((p) => (
          <li key={p.id}>
            <a href={`#/peca/${p.id}`}>
              <FotoPeca id={p.fotoFrenteId} alt={[nomeDe(CATEGORIAS, p.categoria), nomeDe(CORES, p.corPrincipal), p.marca].filter(Boolean).join(', ')} />
            </a>
          </li>
        ))}
      </ul>

      {menu && (
        <div className="menu-mais">
          <a className="botao" href="#/nova">Uma peça</a>
          <a className="botao" href="#/lote">Várias peças (lote)</a>
        </div>
      )}
      <button type="button" className="mais" aria-label="Adicionar peça" aria-expanded={menu} onClick={() => setMenu(!menu)}>
        +
      </button>
    </>
  );
}
