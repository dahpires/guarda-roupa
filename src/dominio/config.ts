import type { Config } from './tipos';

export const configPadrao = (): Config => ({
  limiteImagensMes: 30,
  contagemImagens: {},
  verEmMimAtivo: false,
  alteracoesDesdeBackup: 0,
});
