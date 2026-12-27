import { useLiveQuery } from 'dexie-react-hooks';
import { useState, type FormEvent } from 'react';
import { Opcoes } from '../../componentes/Opcoes';
import { lerConfig } from '../../dados/config';
import { mudarConfig, testarChave } from '../../dados/ia';
import { ErroGemini } from '../../gemini/erros';

export function Gemini() {
  const config = useLiveQuery(lerConfig);
  const [digitada, setDigitada] = useState('');
  const [modelos, setModelos] = useState<string[]>([]);
  const [testando, setTestando] = useState(false);
  const [aviso, setAviso] = useState('');
  const [erro, setErro] = useState('');
  if (!config) return null;

  async function testar(evento: FormEvent) {
    evento.preventDefault();
    setErro('');
    setAviso('');
    setTestando(true);
    try {
      if (digitada.trim()) await mudarConfig({ chaveGemini: digitada.trim() });
      setDigitada('');
      setModelos(await testarChave());
      setAviso('A chave funciona.');
    } catch (e) {
      setErro(e instanceof ErroGemini ? e.message : 'Não foi possível testar a chave.');
    } finally {
      setTestando(false);
    }
  }

  async function apagar() {
    await mudarConfig({ chaveGemini: undefined });
    setModelos([]);
    setErro('');
    setAviso('Chave apagada deste aparelho.');
  }

  const opcoes = modelos.length ? modelos : config.modeloTexto ? [config.modeloTexto] : [];

  return (
    <>
      <h2>Inteligência artificial (Gemini)</h2>
      <p>
        Use uma chave do Google AI Studio de um projeto com cobrança ativa. Restrinja a chave à Gemini API e configure um
        alerta ou limite de gasto no Google.
      </p>
      <p>
        A chave fica só neste aparelho, não vai para o backup e pode ser lida por quem usar o celular desbloqueado. As
        fotos de uma peça só vão para o Google quando você toca em um botão de preencher com IA.
      </p>
      <form onSubmit={(e) => void testar(e)}>
        <label className="campo">
          Chave do Gemini
          <input
            type="password"
            autoComplete="off"
            placeholder={config.chaveGemini ? 'Chave salva (oculta)' : 'Cole a chave aqui'}
            value={digitada}
            onChange={(e) => setDigitada(e.target.value)}
          />
        </label>
        <div className="acoes">
          <button type="submit" disabled={testando || (!digitada.trim() && !config.chaveGemini)}>
            {testando ? 'Testando…' : 'Testar'}
          </button>
          {config.chaveGemini && <button type="button" className="perigo" onClick={() => void apagar()}>Apagar chave</button>}
        </div>
      </form>
      {aviso && <p role="status">{aviso}</p>}
      {erro && <p role="alert">{erro}</p>}
      {opcoes.length > 0 && (
        <Opcoes titulo="Modelo para preencher a ficha" opcoes={opcoes.map((m) => ({ id: m, nome: m }))}
          marcadas={[config.modeloTexto]} aoTocar={(m) => void mudarConfig({ modeloTexto: m })} />
      )}
    </>
  );
}
