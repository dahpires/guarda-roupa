import { EntradaFoto } from '../../componentes/EntradaFoto';
import { criarRascunho } from '../../dados/pecas';

export function Nova() {
  async function criar([arquivo]: File[]) {
    const id = await criarRascunho(arquivo!);
    window.location.replace(`#/peca/${id}/editar`);
  }
  return (
    <>
      <a className="voltar" href="#/">‹ Catálogo</a>
      <h1>Nova peça</h1>
      <p>Comece pela foto da frente.</p>
      <div className="acoes">
        <EntradaFoto camera rotulo="Tirar foto" aoEscolher={criar} />
        <EntradaFoto rotulo="Escolher da galeria" aoEscolher={criar} />
      </div>
    </>
  );
}
