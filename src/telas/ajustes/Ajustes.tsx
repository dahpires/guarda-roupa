import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState, type ChangeEvent } from 'react';
import { exportar, lerBackup, restaurar, type BackupLido } from '../../dados/backup';
import { lerConfig, registrarBackup } from '../../dados/config';
import { ErroDeBackup } from '../../dominio/backup';
import { Bloqueados } from './Bloqueados';
import { Gemini } from './Gemini';

const data = (iso: string) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

export function Ajustes() {
  const config = useLiveQuery(lerConfig);
  const [ocupado, setOcupado] = useState<string>();
  const [arquivo, setArquivo] = useState<File>();
  const [lido, setLido] = useState<BackupLido>();
  const [aviso, setAviso] = useState('');
  const [erro, setErro] = useState('');
  const [espaco, setEspaco] = useState<number>();

  useEffect(() => {
    void navigator.storage?.estimate().then((e) => setEspaco(e.usage));
  }, [lido]);

  async function fazer(mensagem: string, tarefa: () => Promise<void>, falha: string) {
    setOcupado(mensagem);
    setErro('');
    setAviso('');
    try {
      await tarefa();
    } catch (e) {
      setErro(e instanceof ErroDeBackup ? e.message : falha);
    } finally {
      setOcupado(undefined);
    }
  }

  const preparar = () =>
    fazer('Preparando o arquivo…', async () => setArquivo(await exportar()), 'Não foi possível gerar o backup.');

  /** A data do backup é a do conteúdo do arquivo, não a do toque em salvar. */
  const concluir = async (f: File) => {
    await registrarBackup(new Date(f.lastModified).toISOString());
  };

  function baixar(f: File) {
    const url = URL.createObjectURL(f);
    const link = document.createElement('a');
    link.href = url;
    link.download = f.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    setErro('');
    setAviso(`${f.name} enviado para os downloads. Confira se ele apareceu lá.`);
    void concluir(f);
  }

  async function compartilhar(f: File) {
    try {
      await navigator.share({ files: [f] });
      setErro('');
      setAviso('Backup compartilhado.');
      await concluir(f);
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return; // o usuário fechou a janela
      setErro('O navegador não permitiu compartilhar este arquivo. Use "Baixar".');
    }
  }

  async function escolher(evento: ChangeEvent<HTMLInputElement>) {
    const campo = evento.currentTarget;
    const escolhido = campo.files?.[0];
    campo.value = '';
    if (!escolhido) return;
    setLido(undefined);
    await fazer('Conferindo o arquivo…', async () => setLido(await lerBackup(escolhido)), 'Não foi possível ler o arquivo.');
  }

  const confirmar = (backup: BackupLido) =>
    fazer(
      'Restaurando…',
      async () => {
        await restaurar(backup);
        setLido(undefined);
        setArquivo(undefined);
        setAviso('Backup restaurado.');
      },
      'Não foi possível restaurar. Seus dados atuais não foram alterados.',
    );

  const podeCompartilhar = !!arquivo && !!navigator.canShare?.({ files: [arquivo] });

  return (
    <>
      <h1>Ajustes</h1>
      <h2>Backup</h2>
      <p>
        {config?.ultimoBackupEm ? `Último backup: ${data(config.ultimoBackupEm)}.` : 'Nenhum backup feito ainda.'}
        {espaco !== undefined && ` Espaço ocupado: ${(espaco / 1_048_576).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB.`}
      </p>
      <p>O arquivo não é criptografado e contém fotos e dados pessoais. Guarde em um lugar seguro, fora deste aparelho.</p>
      <div className="acoes">
        <button type="button" disabled={!!ocupado} onClick={() => void preparar()}>Exportar backup</button>
        <label className="botao">
          Restaurar backup
          <input type="file" accept=".zip,application/zip" disabled={!!ocupado} onChange={escolher} />
        </label>
      </div>

      {arquivo && !lido && (
        <div className="acoes">
          {podeCompartilhar && (
            <button type="button" className="principal" onClick={() => void compartilhar(arquivo)}>Compartilhar</button>
          )}
          <button type="button" className="principal" onClick={() => baixar(arquivo)}>Baixar</button>
        </div>
      )}

      {lido && (
        <section className="resumo" aria-label="Resumo do backup">
          <p>
            Backup de {data(lido.dados.criadoEm)}: {plural(lido.dados.pecas.length, 'peça', 'peças')} (
            {plural(lido.dados.pecas.filter((p) => p.status === 'rascunho').length, 'rascunho', 'rascunhos')},{' '}
            {plural(lido.dados.pecas.filter((p) => p.status === 'arquivada').length, 'arquivada', 'arquivadas')}),{' '}
            {plural(lido.imagens.length, 'foto', 'fotos')} e {plural(lido.dados.looks.length, 'look', 'looks')}.
          </p>
          {lido.dados.medidas ? (
            <p>
              Medidas: {plural(lido.dados.medidas.length, 'registro do corpo', 'registros do corpo')},{' '}
              {plural(lido.dados.referencias?.length ?? 0, 'peça de referência', 'peças de referência')} e{' '}
              {plural(lido.dados.tamanhos?.length ?? 0, 'tamanho por marca', 'tamanhos por marca')}.
            </p>
          ) : (
            <p><strong>Este backup é antigo e não tem medidas: as medidas atuais serão apagadas.</strong></p>
          )}
          <p><strong>Restaurar apaga tudo o que está no app agora</strong> e coloca o conteúdo do arquivo.</p>
          <div className="acoes">
            <button type="button" className="perigo" disabled={!!ocupado} onClick={() => void confirmar(lido)}>Substituir tudo</button>
            <button type="button" onClick={() => setLido(undefined)}>Cancelar</button>
          </div>
        </section>
      )}

      {ocupado && <p role="status">{ocupado}</p>}
      {aviso && <p role="status">{aviso}</p>}
      {erro && <p role="alert">{erro}</p>}

      <Gemini />
      <Bloqueados />
    </>
  );
}
