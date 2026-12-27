import { useState, type ChangeEvent } from 'react';

interface Props {
  rotulo: string;
  aoEscolher: (arquivos: File[]) => Promise<void>;
  camera?: boolean;
  varias?: boolean;
}

export function EntradaFoto({ rotulo, aoEscolher, camera, varias }: Props) {
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');

  async function mudar(evento: ChangeEvent<HTMLInputElement>) {
    const campo = evento.currentTarget;
    const arquivos = [...(campo.files ?? [])];
    campo.value = ''; // permite escolher o mesmo arquivo de novo
    if (!arquivos.length) return;
    setSalvando(true);
    setErro('');
    try {
      await aoEscolher(arquivos);
    } catch {
      setErro('Não foi possível salvar a foto. Tente outra imagem.');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div>
      <label className="botao">
        {salvando ? 'Salvando foto…' : rotulo}
        <input
          type="file"
          accept="image/*"
          capture={camera ? 'environment' : undefined}
          multiple={varias}
          disabled={salvando}
          onChange={mudar}
        />
      </label>
      {erro && <p role="alert">{erro}</p>}
    </div>
  );
}
