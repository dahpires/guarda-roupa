import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate';
import { corrompido, nomeDoArquivo, validarDados, type DadosBackup } from '../dominio/backup';
import type { Imagem } from '../dominio/tipos';
import { banco } from './banco';
import { gravarConfig, lerConfig } from './config';

// Versões síncronas do fflate: as assíncronas usam workers que a CSP bloqueia.

async function sha256(bytes: Uint8Array<ArrayBuffer>) {
  const resumo = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(resumo), (b) => b.toString(16).padStart(2, '0')).join('');
}

const bytesDe = async (blob: Blob) => new Uint8Array(await blob.arrayBuffer());

const caminho = (id: string) => `imagens/${id}.jpg`;
const caminhoMiniatura = (id: string) => `imagens/${id}-mini.jpg`;

export async function exportar(): Promise<File> {
  const tabelas = banco.tables;
  // Uma leitura só, para o arquivo não misturar dois momentos.
  const [pecas, imagens, looks, simulacoes, pares, atual, medidas, referencias, tamanhos] = await banco.transaction('r', tabelas, () =>
    Promise.all([
      banco.pecas.toArray(),
      banco.imagens.toArray(),
      banco.looks.toArray(),
      banco.simulacoes.toArray(),
      banco.pares.toArray(),
      lerConfig(),
      banco.medidas.toArray(),
      banco.referencias.toArray(),
      banco.tamanhos.toArray(),
    ]),
  );
  const { chaveGemini: _, ...config } = atual;
  const agora = new Date();
  const arquivos: Zippable = {};
  const indice: DadosBackup['imagens'] = [];
  for (const imagem of imagens) {
    const foto = await bytesDe(imagem.blob);
    const mini = await bytesDe(imagem.miniatura);
    // JPEG já é comprimido: guardar sem compressão é bem mais rápido.
    arquivos[caminho(imagem.id)] = [foto, { level: 0 }];
    arquivos[caminhoMiniatura(imagem.id)] = [mini, { level: 0 }];
    indice.push({
      id: imagem.id,
      largura: imagem.largura,
      altura: imagem.altura,
      sha256: await sha256(foto),
      sha256Miniatura: await sha256(mini),
    });
  }
  const dados: DadosBackup = {
    versao: 1,
    criadoEm: agora.toISOString(),
    pecas,
    looks,
    simulacoes,
    pares,
    config,
    imagens: indice,
    medidas,
    referencias,
    tamanhos,
  };
  arquivos['dados.json'] = strToU8(JSON.stringify(dados));
  return new File([new Uint8Array(zipSync(arquivos))], nomeDoArquivo(agora), {
    type: 'application/zip',
    lastModified: agora.getTime(),
  });
}

export interface BackupLido {
  dados: DadosBackup;
  imagens: Imagem[];
}

/** Abre e valida o arquivo inteiro. Não grava nada. */
export async function lerBackup(arquivo: Blob): Promise<BackupLido> {
  let entradas: Record<string, Uint8Array>;
  let bruto: unknown;
  try {
    entradas = unzipSync(await bytesDe(arquivo));
    bruto = JSON.parse(strFromU8(entradas['dados.json']!));
  } catch {
    throw corrompido();
  }
  const dados = validarDados(bruto);

  async function jpeg(nome: string, esperado: string) {
    const bytes = entradas[nome];
    if (!bytes) throw corrompido();
    const copia = new Uint8Array(bytes);
    if ((await sha256(copia)) !== esperado) throw corrompido();
    return new Blob([copia], { type: 'image/jpeg' });
  }

  const imagens: Imagem[] = [];
  for (const i of dados.imagens) {
    imagens.push({
      id: i.id,
      largura: i.largura,
      altura: i.altura,
      blob: await jpeg(caminho(i.id), i.sha256),
      miniatura: await jpeg(caminhoMiniatura(i.id), i.sha256Miniatura),
    });
  }
  return { dados, imagens };
}

/** Substitui tudo em uma única transação; se algo falhar, nada muda. A chave deste aparelho fica. */
export async function restaurar({ dados, imagens }: BackupLido): Promise<void> {
  await banco.transaction('rw', banco.tables, async () => {
    const { chaveGemini } = await lerConfig();
    await Promise.all(banco.tables.map((t) => t.clear()));
    await banco.pecas.bulkAdd(dados.pecas);
    await banco.imagens.bulkAdd(imagens);
    await banco.looks.bulkAdd(dados.looks);
    await banco.simulacoes.bulkAdd(dados.simulacoes);
    await banco.pares.bulkAdd(dados.pares);
    await banco.medidas.bulkAdd(dados.medidas ?? []);
    await banco.referencias.bulkAdd(dados.referencias ?? []);
    await banco.tamanhos.bulkAdd(dados.tamanhos ?? []);
    await gravarConfig({
      ...dados.config,
      ...(chaveGemini && { chaveGemini }),
      // Os dados agora são os do arquivo: não há nada pendente.
      ultimoBackupEm: dados.criadoEm,
      alteracoesDesdeBackup: 0,
    });
  });
}
