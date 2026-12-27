import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { banco } from '../dados/banco';
import { lerConfig } from '../dados/config';
import { deveLembrar, DIAS_DE_ADIAMENTO } from '../dominio/backup';

// Preferência deste aparelho; não vai para o backup.
const ADIADO = 'backupAdiadoAte';

export function LembreteBackup() {
  const [adiadoAte, setAdiadoAte] = useState(() => localStorage.getItem(ADIADO) ?? undefined);
  const dados = useLiveQuery(async () => ({
    config: await lerConfig(),
    primeira: await banco.pecas.orderBy('criadaEm').first(),
  }));
  if (!dados) return null;
  const lembrar = deveLembrar({
    alteracoes: dados.config.alteracoesDesdeBackup,
    ultimoBackupEm: dados.config.ultimoBackupEm,
    primeiraPecaEm: dados.primeira?.criadaEm,
    adiadoAte,
    agora: new Date(),
  });
  if (!lembrar) return null;

  function adiar() {
    const ate = new Date(Date.now() + DIAS_DE_ADIAMENTO * 86_400_000).toISOString();
    localStorage.setItem(ADIADO, ate);
    setAdiadoAte(ate);
  }

  return (
    <div className="lembrete" role="region" aria-label="Lembrete de backup">
      <span>Faça um backup: há mudanças que só existem neste aparelho.</span>
      <a className="botao principal" href="#/ajustes">Fazer backup</a>
      <button type="button" onClick={adiar}>Adiar {DIAS_DE_ADIAMENTO} dias</button>
    </div>
  );
}
