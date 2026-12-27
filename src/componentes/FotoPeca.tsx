import { useLiveQuery } from 'dexie-react-hooks';
import { banco } from '../dados/banco';
import { Miniatura } from './Miniatura';

export function FotoPeca({ id, alt, inteira }: { id: string; alt: string; inteira?: boolean }) {
  const imagem = useLiveQuery(() => banco.imagens.get(id), [id]);
  if (!imagem) return null;
  return <Miniatura blob={inteira ? imagem.blob : imagem.miniatura} alt={alt} />;
}
