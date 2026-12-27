import { configPadrao } from '../dominio/config';
import type { Config } from '../dominio/tipos';
import { banco } from './banco';

const CHAVE = 'config';

export const lerConfig = async (): Promise<Config> => (await banco.config.get(CHAVE)) ?? configPadrao();

export const gravarConfig = async (config: Config) => {
  await banco.config.put(config, CHAVE);
};

/** Conta para o lembrete de backup. A transação em curso precisa incluir `config`. */
export async function registrarAlteracao() {
  const config = await lerConfig();
  await gravarConfig({ ...config, alteracoesDesdeBackup: config.alteracoesDesdeBackup + 1 });
}

export async function registrarBackup(quando: string) {
  await banco.transaction('rw', banco.config, async () => {
    await gravarConfig({ ...(await lerConfig()), ultimoBackupEm: quando, alteracoesDesdeBackup: 0 });
  });
}
