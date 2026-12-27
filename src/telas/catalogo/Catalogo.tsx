import { useLiveQuery } from 'dexie-react-hooks';
import { useState, type ChangeEvent } from 'react';
import { Miniatura } from '../../componentes/Miniatura';
import { banco } from '../../dados/banco';
import { criarRascunho } from '../../dados/pecas';

async function listarFotos() {
  const pecas = await banco.pecas.orderBy('criadaEm').reverse().toArray();
  const imagens = await banco.imagens.bulkGet(pecas.map((p) => p.fotoFrenteId));
  return pecas.flatMap((peca, i) => {
    const imagem = imagens[i];
    return imagem ? [{ id: peca.id, miniatura: imagem.miniatura, criadaEm: peca.criadaEm }] : [];
  });
}

export function Catalogo() {
  const fotos = useLiveQuery(listarFotos);
  const [menuAberto, setMenuAberto] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');

  async function aoEscolher(evento: ChangeEvent<HTMLInputElement>) {
    const campo = evento.currentTarget;
    const arquivo = campo.files?.[0];
    campo.value = ''; // permite escolher o mesmo arquivo de novo
    setMenuAberto(false);
    if (!arquivo) return;
    setSalvando(true);
    setErro('');
    try {
      await criarRascunho(arquivo);
    } catch {
      setErro('Não foi possível salvar a foto. Tente outra imagem.');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <>
      <h1>Catálogo</h1>
      {erro && <p role="alert">{erro}</p>}
      {salvando && <p role="status">Salvando foto…</p>}
      {fotos?.length === 0 && <p>Nenhuma peça ainda. Toque em + para adicionar uma foto.</p>}
      <ul className="grade">
        {fotos?.map((f) => (
          <li key={f.id}>
            <Miniatura
              blob={f.miniatura}
              alt={`Foto de peça adicionada em ${new Date(f.criadaEm).toLocaleString('pt-BR')}`}
            />
          </li>
        ))}
      </ul>

      {menuAberto && (
        <div className="menu-foto">
          <label>
            Tirar foto
            <input type="file" accept="image/*" capture="environment" onChange={aoEscolher} />
          </label>
          <label>
            Escolher da galeria
            <input type="file" accept="image/*" onChange={aoEscolher} />
          </label>
        </div>
      )}
      <button
        type="button"
        className="mais"
        aria-label="Adicionar foto"
        aria-expanded={menuAberto}
        disabled={salvando}
        onClick={() => setMenuAberto((v) => !v)}
      >
        +
      </button>
    </>
  );
}
