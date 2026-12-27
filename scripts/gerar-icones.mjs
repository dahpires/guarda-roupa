// Gera os ícones do app. Uso: node scripts/gerar-icones.mjs
import { chromium } from '@playwright/test';

const svg = (lado, escala) => `<svg xmlns="http://www.w3.org/2000/svg" width="${lado}" height="${lado}" viewBox="0 0 512 512">
<rect width="512" height="512" fill="#1f2a44"/>
<g transform="translate(256 256) scale(${escala}) translate(-256 -256)" fill="none" stroke="#f5f5f2" stroke-width="28" stroke-linecap="round" stroke-linejoin="round">
<path d="M222 160a34 34 0 1 1 34 34v42"/><path d="M256 236 94 350c-18 13-9 40 13 40h298c22 0 31-27 13-40Z"/>
</g></svg>`;

const navegador = await chromium.launch();
const pagina = await navegador.newPage();
for (const [nome, lado, escala] of [['icone-192', 192, 1], ['icone-512', 512, 1], ['icone-mascara-512', 512, 0.75]]) {
  await pagina.setViewportSize({ width: lado, height: lado });
  await pagina.setContent(`<body style="margin:0">${svg(lado, escala)}</body>`);
  await pagina.screenshot({ path: `public/${nome}.png` });
}
await navegador.close();
