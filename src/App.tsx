import { useEffect, useState, useSyncExternalStore } from 'react';
import { BarraInferior } from './componentes/BarraInferior';
import { semFiltros } from './dominio/filtro';
import { rotaDoHash, type Rota } from './dominio/rotas';
import { Ajustes } from './telas/ajustes/Ajustes';
import { Completar } from './telas/cadastro/Completar';
import { Ficha } from './telas/cadastro/Ficha';
import { Lote } from './telas/cadastro/Lote';
import { Nova } from './telas/cadastro/Nova';
import { Catalogo } from './telas/catalogo/Catalogo';
import { Looks } from './telas/looks/Looks';
import { Montar } from './telas/looks/Montar';
import { Medidas } from './telas/medidas/Medidas';
import { Detalhe } from './telas/peca/Detalhe';

function assinar(avisar: () => void) {
  window.addEventListener('hashchange', avisar);
  return () => window.removeEventListener('hashchange', avisar);
}

export function App() {
  const hash = useSyncExternalStore(assinar, () => window.location.hash);
  const rota: Rota = rotaDoHash(hash);
  // Fica aqui para os filtros sobreviverem à ida ao detalhe e à volta.
  const [filtros, setFiltros] = useState(semFiltros);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [hash]);

  function tela() {
    switch (rota.tela) {
      case 'peca': return <Detalhe key={rota.id} id={rota.id} />;
      case 'editar': return <Ficha key={rota.id} id={rota.id} />;
      case 'nova': return <Nova />;
      case 'lote': return <Lote />;
      case 'completar': return <Completar />;
      case 'montar': return <Montar key={rota.id ?? ''} origem={rota.id} />;
      case 'looks': return <Looks />;
      case 'medidas': return <Medidas />;
      case 'ajustes': return <Ajustes />;
      default: return <Catalogo filtros={filtros} mudar={setFiltros} />;
    }
  }

  const aba = rota.tela === 'montar' ? 'looks' : rota.tela === 'looks' || rota.tela === 'medidas' || rota.tela === 'ajustes' ? rota.tela : 'catalogo';
  return (
    <>
      <main>{tela()}</main>
      <BarraInferior atual={aba} />
    </>
  );
}
