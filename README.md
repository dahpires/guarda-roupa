# guarda-roupa

App pessoal para catalogar roupas. A especificação está em [SPEC.md](SPEC.md).

Publicado em https://dahpires.github.io/guarda-roupa/

```sh
npm ci
npm run dev    # desenvolvimento
npm test       # regras
npm run build  # tipos e build
npm run e2e    # fluxos no celular (usa o build)
```

Dependências além das citadas no SPEC: `dexie-react-hooks` (atualiza a tela quando o banco muda)
e `workbox-build` e `workbox-window` (exigidas pelo `vite-plugin-pwa`).

No GitHub, em Settings → Pages, a origem precisa ser **GitHub Actions**.
