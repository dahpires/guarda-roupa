import Dexie, { type EntityTable, type Table } from 'dexie';
import type {
  Config, Imagem, Look, MedidaCorpo, ParPreferido, Peca, PecaReferencia, Simulacao, TamanhoMarca,
} from '../dominio/tipos';

export type Banco = Dexie & {
  pecas: EntityTable<Peca, 'id'>;
  imagens: EntityTable<Imagem, 'id'>;
  looks: EntityTable<Look, 'id'>;
  simulacoes: EntityTable<Simulacao, 'id'>;
  pares: Table<ParPreferido, [string, string]>;
  medidas: EntityTable<MedidaCorpo, 'id'>;
  referencias: EntityTable<PecaReferencia, 'id'>;
  tamanhos: EntityTable<TamanhoMarca, 'id'>;
  config: Table<Config, string>; // registro único, chave externa
};

export const banco = new Dexie('guarda-roupa-v1') as Banco;

banco.version(1).stores({
  pecas: 'id, status, categoria, criadaEm',
  imagens: 'id',
  looks: 'id, cimaId, casacoId, baixoId, tenisId',
  simulacoes: 'id, chave',
  pares: '[aId+bId], aId, bId',
  medidas: 'id, data',
  referencias: 'id, tipo',
  tamanhos: 'id, marca',
  config: '',
});
