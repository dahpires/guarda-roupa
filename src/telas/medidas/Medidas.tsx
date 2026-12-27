import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { banco } from '../../dados/banco';
import { textoDasMedidas } from '../../dominio/medidas';
import { Corpo } from './Corpo';
import { Referencias } from './Referencias';
import { Tamanhos } from './Tamanhos';

export function Medidas() {
  const dados = useLiveQuery(async () => ({
    corpo: await banco.medidas.toArray(),
    referencias: (await banco.referencias.toArray()).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    tamanhos: (await banco.tamanhos.toArray()).sort((a, b) => a.marca.localeCompare(b.marca, 'pt-BR')),
  }));
  const [copia, setCopia] = useState<{ aviso: string; texto?: string }>();
  if (!dados) return <h1>Medidas</h1>;
  const texto = textoDasMedidas(dados.corpo, dados.referencias, dados.tamanhos);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto);
      setCopia({ aviso: 'Medidas copiadas.' });
    } catch {
      setCopia({ aviso: 'Não foi possível copiar sozinho. Selecione o texto abaixo e copie.', texto });
    }
  }

  return (
    <>
      <h1>Medidas</h1>
      <div className="acoes">
        <button type="button" disabled={!texto} onClick={() => void copiar()}>Copiar medidas</button>
      </div>
      {copia && <p role="status">{copia.aviso}</p>}
      {copia?.texto && <textarea readOnly rows={10} aria-label="Texto das medidas" value={copia.texto} />}
      <Corpo medidas={dados.corpo} />
      <Referencias referencias={dados.referencias} />
      <Tamanhos tamanhos={dados.tamanhos} />
    </>
  );
}
