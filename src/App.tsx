import { useSyncExternalStore } from 'react';
import { BarraInferior } from './componentes/BarraInferior';
import { rotaDoHash } from './dominio/rotas';
import { Ajustes } from './telas/ajustes/Ajustes';
import { Catalogo } from './telas/catalogo/Catalogo';
import { Looks } from './telas/looks/Looks';
import { Medidas } from './telas/medidas/Medidas';

const TELAS = { catalogo: Catalogo, looks: Looks, medidas: Medidas, ajustes: Ajustes };

function assinar(avisar: () => void) {
  window.addEventListener('hashchange', avisar);
  return () => window.removeEventListener('hashchange', avisar);
}

export function App() {
  const rota = rotaDoHash(useSyncExternalStore(assinar, () => window.location.hash));
  const Tela = TELAS[rota];
  return (
    <>
      <main>
        <Tela />
      </main>
      <BarraInferior atual={rota} />
    </>
  );
}
