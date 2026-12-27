export const LADO_MAXIMO = 1200;
export const LADO_MINIATURA = 320;
export const QUALIDADE_JPEG = 0.82;

export function dimensionar(largura: number, altura: number, ladoMaximo: number) {
  const escala = Math.min(1, ladoMaximo / Math.max(largura, altura));
  return {
    largura: Math.max(1, Math.round(largura * escala)),
    altura: Math.max(1, Math.round(altura * escala)),
  };
}
