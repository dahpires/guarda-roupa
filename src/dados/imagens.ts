import { analisarCor, LADO_ANALISE, type CorDaFoto } from '../dominio/cor';
import { dimensionar, LADO_MAXIMO, LADO_MINIATURA, QUALIDADE_JPEG } from '../dominio/imagem';
import type { Imagem } from '../dominio/tipos';

function desenhar(origem: ImageBitmap, ladoMaximo: number) {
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
  return { tela, ctx, largura, altura };
}

function paraJpeg(origem: ImageBitmap, ladoMaximo: number) {
  const { tela, largura, altura } = desenhar(origem, ladoMaximo);
  return new Promise<{ blob: Blob; largura: number; altura: number }>((ok, falha) => {
    tela.toBlob(
      (blob) => (blob ? ok({ blob, largura, altura }) : falha(new Error('Falha ao gerar JPEG'))),
      'image/jpeg',
      QUALIDADE_JPEG,
    );
  });
}

/** Corrige a orientação e recodifica, o que também remove localização e outros metadados. */
export async function processarFoto(arquivo: Blob): Promise<{ imagem: Imagem; analise: CorDaFoto }> {
  const bitmap = await createImageBitmap(arquivo, { imageOrientation: 'from-image' });
  try {
    const foto = await paraJpeg(bitmap, LADO_MAXIMO);
    const miniatura = await paraJpeg(bitmap, LADO_MINIATURA);
    const copia = desenhar(bitmap, LADO_ANALISE);
    const { data } = copia.ctx.getImageData(0, 0, copia.largura, copia.altura);
    return {
      imagem: { id: crypto.randomUUID(), ...foto, miniatura: miniatura.blob },
      analise: analisarCor(data, copia.largura, copia.altura),
    };
  } finally {
    bitmap.close();
  }
}

/** JPEG em base64 com o maior lado limitado, para enviar à IA. */
export async function paraBase64(blob: Blob, ladoMaximo: number): Promise<string> {
  const bitmap = await createImageBitmap(blob);
  try {
    const { tela } = desenhar(bitmap, ladoMaximo);
    return tela.toDataURL('image/jpeg', QUALIDADE_JPEG).split(',')[1]!;
  } finally {
    bitmap.close();
  }
}
