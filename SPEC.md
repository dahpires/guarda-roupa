# Guarda-roupa: especificação final (v1)

App pessoal, em português do Brasil, para catalogar cerca de 60 peças, filtrar por cor, montar looks e ver o look simulado no próprio usuário. Uso principal: Chrome no Android.

## 1. Decisões fechadas

| Tema | Decisão |
|---|---|
| Formato | PWA instalável, sem servidor próprio e sem login |
| Hospedagem | GitHub Pages, em repositório público |
| Dados | Só no aparelho (IndexedDB), com backup em arquivo |
| IA | Gemini API, com a chave do próprio usuário |
| Tela inicial | Catálogo |
| Categorias | Camiseta, camisa de botão, casaco, calça, bermuda, tênis |
| Usuários | Um |

**Fora da v1:** relógios, sapatos sociais, cintos, sincronização em nuvem, várias pessoas, integração com lojas, previsão do tempo, histórico de uso, recorte de fundo e camisa aberta sobre camiseta.

## 2. Princípios

1. Cadastrar uma peça leva menos de 30 segundos, sem contar a espera pela IA.
2. Tudo funciona offline, exceto as duas funções que usam o Gemini.
3. Sem chave ou sem internet, o cadastro manual continua completo.
4. A IA sugere e o usuário confirma. Ela nunca sobrescreve um campo editado à mão.
5. Nenhuma foto sai do aparelho sem uma ação explícita do usuário.

## 3. Tecnologia

- Vite, React e TypeScript em modo `strict`
- Dexie (IndexedDB), `vite-plugin-pwa` e `fflate` (zip)
- CSS simples com variáveis, sem biblioteca de componentes
- Vitest para as regras e Playwright para os fluxos, com viewport de celular
- Publicação por GitHub Actions a cada push na `main`, só se os testes passarem
- Rotas com hash (`#/looks`), porque o Pages não redireciona rotas

Não adicionar outras dependências sem justificar.

```
src/
  dominio/      regras puras, sem React nem banco: cores, combinacao, tipos
  dados/        Dexie, backup, imagens
  gemini/       cliente, prompts, validação
  telas/        uma pasta por tela
  componentes/
```

## 4. Modelo de dados

Banco: `guarda-roupa-v1`. IDs são UUID e datas são ISO 8601.

```ts
type Categoria = 'camiseta' | 'camisa' | 'casaco' | 'calca' | 'bermuda' | 'tenis';
type Cor = 'preto' | 'branco' | 'cinza' | 'bege' | 'marrom' | 'marinho' | 'azul'
  | 'azul-claro' | 'verde' | 'verde-militar' | 'amarelo' | 'laranja'
  | 'vermelho' | 'vinho' | 'rosa' | 'roxo';
type Estampa = 'lisa' | 'listrada' | 'xadrez' | 'estampada' | 'outra';
type Clima = 'quente' | 'ameno' | 'frio';

interface Peca {
  id: string;
  status: 'rascunho' | 'ativa' | 'arquivada';
  categoria?: Categoria;          // obrigatória quando ativa
  fotoFrenteId: string;
  fotoVersoId?: string;
  corPrincipal?: Cor;             // obrigatória quando ativa
  corHex?: string;                // tom real, para ordenar o filtro
  coresSecundarias: Cor[];        // até 3
  estampa: Estampa;               // padrão: lisa
  formalidade: 1 | 2 | 3 | 4 | 5; // 1 = esporte, 5 = social
  climas: Clima[];                // ao menos 1
  manga?: 'curta' | 'longa' | 'sem';
  marca?: string;
  tamanho?: string;
  notas?: string;
  camposEditados: string[];       // campos que a IA não pode alterar
  criadaEm: string;
  atualizadaEm: string;
}

interface Imagem { id: string; blob: Blob; miniatura: Blob; largura: number; altura: number; }

interface Look {
  id: string;
  nome?: string;
  cimaId: string;                 // camiseta ou camisa
  casacoId?: string;
  baixoId: string;                // calça ou bermuda
  tenisId: string;
  criadoEm: string;
}

interface Simulacao { id: string; chave: string; imagemId: string; modelo: string; criadaEm: string; }

// ids em ordem alfabética
interface ParPreferido { aId: string; bId: string; valor: 'gostei' | 'bloqueado'; }

interface MedidaCorpo { id: string; data: string; valores: Record<string, number>; }
interface PecaReferencia { id: string; nome: string; tipo: 'cima' | 'baixo' | 'tenis'; valores: Record<string, number>; notas?: string; }
interface TamanhoMarca { id: string; marca: string; categoria: Categoria; tamanho: string; notas?: string; }

interface Config {
  chaveGemini?: string;           // nunca vai para backup nem log
  modeloTexto?: string;
  modeloImagem?: string;
  limiteImagensMes: number;       // padrão: 30
  contagemImagens: Record<string, number>; // 'AAAA-MM' -> total
  fotoCorpoId?: string;
  verEmMimAtivo: boolean;         // padrão: false
  ultimoBackupEm?: string;
  alteracoesDesdeBackup: number;
}
```

**Padrões por categoria**, usados quando a IA não preenche:

| Categoria | Formalidade | Climas |
|---|---|---|
| Camiseta | 1 | quente, ameno, frio |
| Camisa | 3 | quente, ameno, frio |
| Casaco | 2 | ameno, frio |
| Calça | 2 | ameno, frio |
| Bermuda | 1 | quente, ameno |
| Tênis | 1 | quente, ameno, frio |

**Imagens:** corrigir a orientação, reduzir para no máximo 1200 px no maior lado e salvar em JPEG com qualidade 0,82. A miniatura tem 320 px. Recodificar também remove localização e outros metadados.

**Exclusão:** a ação padrão é arquivar. Excluir de vez pede confirmação e apaga, na mesma transação, as fotos, os looks, as simulações e as preferências ligados à peça.

## 5. Telas

Barra inferior: **Catálogo**, **Looks**, **Medidas** e **Ajustes**. Botão "+" flutuante no Catálogo.

### 5.1 Catálogo (tela inicial)
- Grade de 3 colunas com a foto da frente.
- Faixa fixa de categorias e, abaixo, faixa de bolinhas de cor. Um toque aplica e outro remove.
- Com uma cor ativa, aparece o ajuste **Exata / Parecida / Ampla**. O padrão é Parecida.
- Mais filtros em um painel: estampa, clima, formalidade, marca e arquivadas.
- Busca por marca, notas e nome da categoria, sem diferenciar acentos.
- Contador de resultados e botão "Limpar filtros".
- Se houver rascunhos, aviso "N peças para completar".

### 5.2 Cadastro
- **Uma peça:** câmera ou galeria para a frente, "Adicionar verso" opcional e ficha na mesma tela.
- **Lote:** escolher ou tirar várias fotos. Cada uma vira um rascunho; depois, o app percorre os rascunhos com "Salvar e próxima".
- No lote, "É o verso da anterior" junta a foto à peça anterior.
- Categoria, cor, estampa e clima são botões de toque, sem listas suspensas.
- Sair no meio mantém o rascunho.

### 5.3 Detalhe da peça
- Alternar entre frente e verso, ampliar, editar, arquivar e excluir.
- Botão principal: **Montar look com esta peça**.
- Lista dos looks salvos que usam a peça.

### 5.4 Montar look
- Quatro espaços: cima, casaco (opcional), baixo e tênis, em forma de colagem.
- A peça de origem começa travada. Qualquer espaço pode ser travado ou destravado.
- Setas em cada espaço trocam a peça, na ordem da pontuação do look resultante.
- "Outra sugestão" troca tudo o que não está travado.
- Seletor de clima: qualquer, quente, ameno ou frio.
- Mostrar nota e motivo curto, por exemplo: "Branco combina com azul; formalidade próxima".
- Ações: **Salvar**, **Gostei**, **Não combina** e **Ver em mim**.
- "Não combina" pergunta quais duas peças não funcionam juntas e bloqueia esse par.

### 5.5 Looks
Lista dos looks salvos, com colagem, simulação (se houver), renomear e excluir. "Novo look" abre o montador sem peça travada. Looks com peça arquivada continuam visíveis, com um aviso.

### 5.6 Medidas
- **Corpo (cm):** pescoço, ombro, peito, cintura, quadril, braço, entrepernas e pé, com data e histórico.
- **Peças de referência:** cima (ombro, peito, comprimento, manga), baixo (cintura, quadril, gancho, entrepernas, barra) e tênis (palmilha).
- **Tamanho por marca.**
- Botão "Copiar medidas", que gera texto para usar ao comprar.
- Aceitar vírgula decimal.

### 5.7 Ajustes
- Chave do Gemini (campo oculto), botões "Testar" e "Apagar chave", e escolha dos modelos.
- Ativar "Ver em mim", foto de corpo inteiro, limite mensal e contagem do mês.
- Exportar e restaurar backup, data do último backup e espaço ocupado.
- Lista de cores e pares bloqueados, com opção de desbloquear.

## 6. Cores

### 6.1 Paleta

| Cor | Hex | Parecida inclui | Ampla também inclui |
|---|---|---|---|
| preto | `#1C1C1E` | cinza | marinho |
| branco | `#F5F5F2` | bege | cinza |
| cinza | `#8A8D91` | preto | branco |
| bege | `#D2BE9C` | branco, marrom | amarelo |
| marrom | `#6B4429` | bege | verde-militar, vinho, laranja |
| marinho | `#1F2A44` | azul | preto, azul-claro, roxo |
| azul | `#3B6BA5` | marinho, azul-claro | roxo |
| azul-claro | `#A9C8E8` | azul | marinho |
| verde | `#3F8F4F` | verde-militar | amarelo |
| verde-militar | `#5A5D3A` | verde | marrom, bege |
| amarelo | `#E8C23A` | laranja | bege |
| laranja | `#E07B2E` | amarelo, vermelho | marrom |
| vermelho | `#C8282D` | vinho, laranja | rosa |
| vinho | `#6A1B2D` | vermelho | marrom, roxo, rosa |
| rosa | `#E79AB0` | roxo | vermelho, vinho |
| roxo | `#6B4A9C` | rosa | marinho, vinho |

### 6.2 Filtro
- **Exata** usa só a cor tocada. **Parecida** soma a terceira coluna. **Ampla** soma também a quarta.
- A peça entra se a cor principal ou alguma secundária estiver no conjunto.
- Ordem: cor principal igual à tocada; principal no conjunto; só secundária no conjunto. Empates: menor distância OKLab entre `corHex` e o hex da cor tocada; peça sem `corHex` vai para o fim do grupo.

### 6.3 Cor pela foto, sem IA
1. Usar uma cópia de 100 px e estimar o fundo pela mediana das bordas.
2. Descartar pixels próximos do fundo (distância OKLab menor que 0,08). Se sobrar menos de 10%, usar os 50% centrais da imagem.
3. Agrupar com k-means (k = 3) em OKLab, com inicialização fixa, e usar o maior grupo como `corHex`.
4. Calcular o croma em OKLab, `√(a² + b²)`. Se for menor que 0,03, comparar só com preto, cinza e branco; senão, com a paleta inteira. A cor sugerida é a de menor distância euclidiana em OKLab.

Casos de teste do passo 4: `#2B3A67` marinho; `#5B7FA8` azul; `#BFD9F2` azul-claro; `#2A2A2A` preto; `#B5B5B5` cinza; `#FFFFFF` branco; `#4B5320` verde-militar; `#7B1E3A` vinho.

## 7. Combinações

Função pura, sem rede. Usa só peças ativas.

### 7.1 Geração
- Um look tem cima, baixo e tênis. Casaco segue o clima: **frio** exige, se houver algum ativo; **quente** não usa; **ameno** e **qualquer** só usam se estiver travado ou se o usuário tocar em "Adicionar casaco".
- Peça travada sempre vence as regras de clima.
- Gerar todas as combinações, descartar as que têm par bloqueado e ordenar pela nota. Desempate pelos ids, para o resultado ser previsível.
- Mostrar looks com nota de 65 ou mais. Se houver menos de 3, completar com os melhores restantes e o aviso "Combinação ousada".
- Nas 10 primeiras sugestões, no máximo 2 com o mesmo par cima + baixo, exceto se ambos estiverem travados.
- Se faltar uma categoria, explicar qual peça precisa ser cadastrada.

### 7.2 Nota (0 a 100)

`nota = 50 × cor + 20 × formalidade + 15 × estampa + 15 × clima + bônus`

Limitar entre 0 e 100 e arredondar só no final.

**Cor.** Neutras: preto, branco, cinza, bege, marrom e marinho. Para cada par, usar a cor principal e a primeira regra que servir:

| Ordem | Regra | Valor |
|---|---|---|
| 1 | Conflito: vermelho com rosa, verde, laranja ou vinho; laranja com rosa, roxo ou vinho; verde com roxo; amarelo com rosa | 0,2 |
| 2 | Preto com marrom | 0,6 |
| 3 | Preto com marinho | 0,7 |
| 4 | Mesma cor, neutra | 0,8 |
| 5 | Mesma cor, não neutra | 0,6 |
| 6 | Duas neutras | 1,0 |
| 7 | Uma neutra | 0,9 |
| 8 | Uma está na coluna "Parecida" da outra | 0,7 |
| 9 | Demais | 0,5 |

Pesos dos pares:

| Par | Sem casaco | Com casaco |
|---|---|---|
| cima + baixo | 0,50 | 0,30 |
| tênis + baixo | 0,25 | 0,10 |
| tênis + cima | 0,25 | 0,10 |
| casaco + cima | - | 0,25 |
| casaco + baixo | - | 0,25 |

`cor = (média ponderada + menor valor entre os pares da tabela) / 2`

**Formalidade.** Diferença entre a maior e a menor: 0 = 1,0; 1 = 0,85; 2 = 0,5; 3 = 0,2; 4 = 0.

**Estampa.** Número de peças não lisas: 0 = 0,9; 1 = 1,0; 2 = 0,4; 3 ou mais = 0,1.

**Clima.** Com clima escolhido: fração das peças que o aceitam. Com "qualquer": 1,0 se todas têm algum clima em comum, senão 0,3.

**Bônus.** "Gostei" marca todos os pares do look. Cada par marcado soma 5, com máximo de 10.

### 7.3 Casos de teste

Clima "qualquer", com clima em comum e sem bônus:

| Look | Nota |
|---|---|
| Camiseta branca lisa (1), calça azul lisa (2), tênis branco liso (1) | 87 |
| Camiseta vermelha estampada (1), bermuda verde xadrez (1), tênis preto liso (1) | 60 |

## 8. Gemini

### 8.1 Regras gerais
- Chamar a API REST direto do navegador, com a chave no cabeçalho `x-goog-api-key`, nunca na URL.
- Não fixar nomes de modelo no código das telas. Listar os disponíveis pela própria API e sugerir um padrão, conferido na documentação oficial no dia da implementação.
- Usar a chave de um projeto com cobrança ativa. O app explica isso em Ajustes.
- Tempo limite: 30 s para a ficha e 120 s para a imagem.
- Repetir automaticamente uma vez, só na ficha e só em erro 429 ou 5xx. **Nunca** repetir sozinho a geração de imagem.
- Mensagens distintas para: sem internet, chave inválida, cobrança inativa, limite atingido, conteúdo recusado e resposta inválida.

### 8.2 Preencher a ficha
- Acionado por "Preencher com IA" ou, no lote, "Preencher todas". Processar uma peça por vez, com progresso e cancelamento.
- Enviar só as fotos daquela peça, em até 768 px.
- Pedir JSON com esquema: `categoria`, `corPrincipal`, `corHex`, `coresSecundarias`, `estampa`, `formalidade`, `climas`, `manga` e `marca` (só se estiver legível).
- Validar cada campo. Valor fora das listas é ignorado, sem descartar o resto.

Prompt:

> Analise a peça de roupa principal destas fotos (frente e, se houver, verso). Ignore fundo, cabide e pessoas. Responda só com o JSON do esquema, usando apenas os valores permitidos. Formalidade: 1 esporte, 2 casual, 3 casual arrumado, 4 social leve, 5 social. Informe a marca somente se estiver legível; caso contrário, omita.

### 8.3 Ver em mim
- Desligado por padrão. Ao ativar, explicar que a foto de corpo inteiro e as fotos das peças vão para o Google e que há cobrança. Pedir que o usuário use apenas uma foto dele mesmo.
- Antes de gerar, confirmar com "Usar 1 de N imagens restantes no mês".
- Enviar a foto do usuário e a frente de cada peça do look. O verso não é enviado.
- `chave` = ids das peças + id da foto de corpo + ids das fotos das peças. Se já existir simulação, abrir a salva, sem custo. "Gerar de novo" pede nova confirmação.
- Contar a imagem quando a API devolver uma. Em caso de queda após o envio, contar também, porque pode ter havido cobrança.
- Bloquear toques repetidos durante a geração.
- Exibir sempre: **"Simulação de estilo. Não mostra o caimento real."**

Prompt:

> Gere uma foto realista de corpo inteiro da pessoa da primeira imagem vestindo exatamente as peças das imagens seguintes: [lista por espaço]. Mantenha o rosto, o tipo de corpo, o tom de pele e o cabelo da pessoa. Preserve cores, estampas e detalhes das peças. Não acrescente outras roupas ou acessórios. Fundo neutro e luz natural.

## 9. Backup

- Arquivo `guarda-roupa-AAAA-MM-DD.zip` com `dados.json` (com `versao: 1`) e a pasta `imagens/`.
- Inclui peças, looks, simulações, preferências, medidas, a foto de corpo e as configurações, **exceto a chave**.
- Avisar que o arquivo não é criptografado e contém foto e medidas pessoais.
- Oferecer o compartilhamento do Android e, se não houver suporte, o download.
- Restaurar **substitui tudo**: validar o arquivo inteiro antes, mostrar um resumo, pedir confirmação e gravar em uma única transação. Se falhar, os dados atuais ficam intactos. A chave atual do aparelho é mantida.
- Lembrar após 10 alterações ou 14 dias com alguma alteração pendente. O aviso pode ser adiado por 3 dias.
- Pedir armazenamento persistente ao navegador (`navigator.storage.persist()`).

## 10. Segurança

- Nenhuma chave, foto ou dado pessoal no repositório, nos testes ou nos logs. Testes usam imagens geradas.
- Política de conteúdo (CSP) que só permita conexão com o próprio site e `https://generativelanguage.googleapis.com`.
- Sem analytics, fontes externas ou scripts de terceiros.
- Outros sites publicados na mesma conta do GitHub Pages dividem a mesma origem e poderiam ler estes dados. Não publicar código de terceiros nessa conta, ou usar um domínio próprio.
- A chave fica legível para quem tiver acesso ao aparelho desbloqueado. Restringi-la à Gemini API e configurar um alerta ou limite de gasto no Google.

## 11. Etapas

Fazer uma por vez, em ordem. Cada etapa termina com testes passando, app publicado e teste do usuário no celular.

### Etapa 1A: base
Projeto, publicação, instalação, navegação, banco e imagens.
- [ ] Instala no Android e abre em modo avião.
- [ ] Uma foto salva continua lá após fechar o app.

### Etapa 1B: cadastro e catálogo
Seções 5.1 a 5.3, sem IA e sem o botão "Montar look".
- [ ] Cadastra peça com frente e verso, individualmente e em lote.
- [ ] Um rascunho interrompido pode ser retomado.
- [ ] Com 60 peças de teste, filtrar responde em menos de 200 ms.

### Etapa 1C: cor
Seção 6 completa.
- [ ] Todos os casos da seção 6.3 passam.
- [ ] Tocar em azul com "Parecida" mostra azul, marinho e azul-claro.

### Etapa 1D: backup
Seção 9, para os dados existentes.
- [ ] Exportar, limpar os dados e restaurar devolve tudo igual.
- [ ] Arquivo corrompido não altera os dados atuais.
- [ ] O zip não contém a chave.

**Pausa obrigatória:** o usuário cadastra 10 peças reais. Se passar de 30 segundos por peça, ajustar antes de seguir.

### Etapa 2: ficha com Gemini
Seções 8.1 e 8.2.
- [ ] Funciona no navegador do celular com a chave real.
- [ ] Campos editados à mão não mudam.
- [ ] Cada erro da seção 8.1 mostra sua mensagem, e o cadastro manual segue disponível.
- [ ] Em 10 peças reais, categoria e cor principal acertam em pelo menos 8.

### Etapa 3: montar look
Seções 5.4, 5.5 e 7.
- [ ] Os casos da seção 7.3 passam.
- [ ] A peça de origem nunca é trocada enquanto travada.
- [ ] Par bloqueado não aparece em nenhuma sugestão.
- [ ] Com 60 peças, sugere em menos de 500 ms.

### Etapa 4: ver em mim
Seção 8.3. **Só começar se o teste manual de 3 looks no app do Gemini convencer o usuário.**
- [ ] Nenhuma imagem é gerada sem confirmação.
- [ ] Abrir um look já simulado não chama a API.
- [ ] Ao atingir o limite mensal, o botão é bloqueado e explica o motivo.

### Etapa 5: medidas
Seção 5.6, com inclusão no backup.
- [ ] Aceita `42,5`, mantém o histórico e copia o texto.
- [ ] Um backup antigo, sem medidas, ainda pode ser restaurado.

## 12. Instruções para quem desenvolver

- Implementar apenas a etapa pedida. Não antecipar as seguintes.
- Em caso de dúvida, seguir este documento; se ele não responder, perguntar.
- Escrever primeiro os testes das regras em `src/dominio`.
- Nos testes automáticos, simular a API. Nunca gastar a chave do usuário.
- Botões com pelo menos 44 px, textos de acessibilidade nas imagens e nome escrito junto de cada cor.

## 13. A confirmar durante o desenvolvimento

| Ponto | Quando | Se falhar |
|---|---|---|
| Gemini aceita chamadas diretas do navegador | Início da etapa 2 | Criar um intermediário mínimo ou rever a arquitetura |
| Modelos e preços atuais | Etapas 2 e 4 | Trocar o modelo em Ajustes |
| Qualidade da simulação com o rosto e as peças do usuário | Antes da etapa 4 | Cortar a etapa 4 |
