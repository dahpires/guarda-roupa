import { useState } from 'react';
import { EntradaFoto } from '../../componentes/EntradaFoto';
import { FotoPeca } from '../../componentes/FotoPeca';
import { PreencherTodas } from '../../componentes/PreencherTodas';
import { banco } from '../../dados/banco';
import { marcarLote } from '../../dados/lote';
import { criarRascunho } from '../../dados/pecas';

export function Lote() {
  const [fotos, setFotos] = useState<string[]>([]);
  const [preenchendo, setPreenchendo] = useState(false);
  const [loteId] = useState(() => crypto.randomUUID());

  async function adicionar(arquivos: File[]) {
    let falhas = 0;
    // Uma por vez, para manter a ordem e não estourar a memória do celular.
    for (const arquivo of arquivos) {
      try {
        const id = await criarRascunho(arquivo);
        marcarLote(id, loteId);
        const peca = await banco.pecas.get(id);
        setFotos((atuais) => [...atuais, peca!.fotoFrenteId]);
      } catch {
        falhas++;
      }
    }
    if (falhas) throw new Error(`${falhas} fotos falharam`);
  }

  return (
    <>
      <a className="voltar" href="#/">‹ Catálogo</a>
      <h1>Várias peças</h1>
      <p>Cada foto vira um rascunho. Se fotografar o verso, tire logo depois da frente.</p>
      <div className="acoes">
        <EntradaFoto camera rotulo="Tirar foto" aoEscolher={adicionar} />
        <EntradaFoto varias rotulo="Escolher da galeria" aoEscolher={adicionar} />
        <PreencherTodas aoMudar={setPreenchendo} />
        {fotos.length > 0 && !preenchendo && <a className="botao principal" href="#/completar">Completar agora</a>}
      </div>
      <ul className="grade">
        {fotos.map((id, i) => (
          <li key={id}><FotoPeca id={id} alt={`Foto ${i + 1} do lote`} /></li>
        ))}
      </ul>
    </>
  );
}
