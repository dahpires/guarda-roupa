import { useEffect } from 'react';
import { banco } from '../../dados/banco';

/** Abre o rascunho mais antigo; sem rascunhos, volta ao catálogo. */
export function Completar() {
  useEffect(() => {
    void banco.pecas
      .orderBy('criadaEm')
      .filter((p) => p.status === 'rascunho')
      .first()
      .then((p) => window.location.replace(p ? `#/peca/${p.id}/editar` : '#/'));
  }, []);
  return null;
}
