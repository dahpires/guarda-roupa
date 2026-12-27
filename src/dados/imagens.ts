import { dimensionar, LADO_MAXIMO, LADO_MINIATURA, QUALIDADE_JPEG } from '../dominio/imagem';
import type { Imagem } from '../dominio/tipos';

function paraJpeg(origem: ImageBitmap, ladoMaximo: number) {
  const { largura, altura } = dimensionar(origem.width, origem.height, ladoMaximo);
  const tela = document.createElement('canvas');
  tela.width = largura;
  tela.height = altura;
  const ctx = tela.getContext('2d');
  if (!ctx) throw new Error('Canvas indisponível');
  // JPEG não tem transparência: sem fundo, áreas vazias ficariam pretas.
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, largura, altura);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(origem, 0, 0, largura, altura);
  return new Promise<{ blob: Blob; largura: number; altura: number }>((ok, falha) => {
    tela.toBlob(
      (blob) => (blob ? ok({ blob, largura, altura }) : falha(new Error('Falha ao gerar JPEG'))),
      'image/jpeg',
      QUALIDADE_JPEG,
    );
  });
}

/** Corrige a orientação e recodifica, o que também remove localização e outros metadados. */
export async function processarFoto(arquivo: Blob): Promise<Imagem> {
  const bitmap = await createImageBitmap(arquivo, { imageOrientation: 'from-image' });
  try {
    const foto = await paraJpeg(bitmap, LADO_MAXIMO);
    const miniatura = await paraJpeg(bitmap, LADO_MINIATURA);
    return { id: crypto.randomUUID(), ...foto, miniatura: miniatura.blob };
  } finally {
    bitmap.close();
  }
}
