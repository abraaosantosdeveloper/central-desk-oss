# CentralDesk · front-end

Sistema de chamados de suporte entre setores, de código aberto, desenvolvido por **Abraão Filipi dos Santos**. Este repositório contém as telas, escritas em HTML, CSS e JavaScript puros: não há framework nem etapa de compilação, e os arquivos do repositório são o que o navegador recebe.

A API (Node.js) fica em outro repositório, `central-desk-api-node`, onde estão o banco de dados, o envio de e-mails e a documentação completa dos endpoints.

## Como rodar

O front são só arquivos estáticos: não há instalação nem build. Você precisa da API ligada e de um servidor de arquivos, aqui o Live Server do VS Code.

### 1. Ligue a API

Na pasta `central-desk-api-node`, escolha uma das opções (a API precisa de Node.js; o front não).

**Com o seu banco (local ou Railway),** depois de preparar o banco e preencher o `.env` como explica o README da API. No `.env`, use `FRONT_BASE_URL=http://127.0.0.1:5500`.

```bash
npm install
npm run db:migrate   # só na primeira vez ou quando o banco mudar
npm run dev
```

**Só para testar, sem instalar banco:**

```bash
npm install
npm run dev:local    # o terminal mostra o login de teste e os códigos enviados
```

Nos dois casos a API fica em `http://localhost:8080`.

### 2. Instale o Live Server

No VS Code, abra **Extensões** (`Ctrl + Shift + X`), procure **Live Server** (de Ritwick Dey) e instale.

### 3. Abra o site

Abra a pasta `central-desk-front-end` no VS Code (**Arquivo > Abrir Pasta**) e clique em **Go Live**, no canto inferior direito. O site abre em `http://127.0.0.1:5500`. Se o botão não aparecer, feche e abra o VS Code.

Não é preciso configurar nada: o `index.html` está na raiz e a tela atual vai depois do `#` (por exemplo, `/#/fila`), então atualizar a página funciona.

### Se algo não funcionar

| O que acontece | O que conferir |
| --- | --- |
| Aviso "Não foi possível falar com o servidor" | A API está ligada em `http://localhost:8080`? |
| O login volta para a tela de entrada | O site e a API usam o mesmo nome: `127.0.0.1` nos dois, ou `localhost` nos dois |
| Erro de CORS no console do navegador | O site está na porta 5500? Outra porta precisa entrar em `CORS_ORIGINS` na API |
| Tela branca ou arquivos com erro 404 | A pasta aberta no VS Code é a própria `central-desk-front-end`, e não uma pasta acima dela? |
| O link de um e-mail dá 404 no computador | O Live Server não conhece esse endereço. Coloque `#` antes do caminho: `/#/usuarios` |

### Configuração (opcional)

Em `localhost` ou `127.0.0.1`, o front chama a API na porta 8080 do mesmo endereço.

`config.json`, editado à mão:

| Chave | O que é |
| --- | --- |
| `supportTeamName` | Nome da equipe de atendimento; o mesmo do departamento no banco |
| `emailPlaceholder` | Exemplo mostrado nos campos de e-mail |
| `apiUrl` | Opcional. Endereço da API quando não for o padrão |

## Sumário

- [Como rodar](#como-rodar)
- [Requisitos](#requisitos)
- [Perfis e permissões](#perfis-e-permissões)
- [Regras de negócio](#regras-de-negócio)
- [Regras de interface](#regras-de-interface)
- [Publicação na Vercel](#publicação-na-vercel)
- [Arquitetura](#arquitetura)
- [API consumida](#api-consumida)
- [Segurança](#segurança)
- [Contribuindo](#contribuindo)
- [Limites conhecidos](#limites-conhecidos)
- [Licença e autoria](#licença-e-autoria)

## Requisitos

### Funcionais

| Código | Requisito |
| --- | --- |
| RF01 | Criar conta com nome, CPF, departamento, e-mail e senha, e confirmar o e-mail por código |
| RF02 | Entrar com e-mail e senha, com verificação em duas etapas por código e opção de confiar no navegador |
| RF03 | Recuperar a senha por código enviado ao e-mail |
| RF04 | Trocar obrigatoriamente a senha temporária no primeiro acesso após uma redefinição |
| RF05 | Abrir chamado com título, categoria, prioridade e descrição, com rascunho salvo no navegador |
| RF06 | Editar o chamado enquanto ele estiver na fila |
| RF07 | Ver a fila, assumir, encerrar com resolução, reatribuir e reabrir chamados |
| RF08 | Conversar dentro do chamado |
| RF09 | Listar chamados com busca, filtros, ordem e paginação, e ver o quadro dos próprios atendimentos |
| RF10 | Acompanhar o painel ao vivo e as métricas por período e setor |
| RF11 | Exportar os chamados em planilha |
| RF12 | Gerenciar contas: editar, mudar privilégio, redefinir senha, desativar, reativar e anonimizar |
| RF13 | Aprovar ou recusar pedidos de entrada na equipe de atendimento |
| RF14 | Criar, editar e arquivar categorias |
| RF15 | Receber notificações dos acontecimentos enquanto a aba está aberta |
| RF16 | Alterar nome e senha, gerenciar a verificação em duas etapas e os navegadores confiáveis, e encerrar a própria conta |
| RF17 | Consultar a ajuda em qualquer tela |

### Não funcionais

| Código | Requisito |
| --- | --- |
| RNF01 | **Responsividade:** todas as telas funcionam a partir de 320 px de largura |
| RNF02 | **Usabilidade:** as 10 heurísticas de Nielsen |
| RNF03 | **Acessibilidade:** navegação por teclado, foco visível, nomes para leitor de tela, alvos de toque de 44 px e respeito à preferência por menos movimento |
| RNF04 | **Retorno visual:** toda espera e toda ação mostram o que está acontecendo |
| RNF05 | **Economia:** consulta a cada 1 minuto, somente com a página aberta e à vista, e sem buscar o mesmo dado duas vezes |
| RNF06 | **Segurança:** tokens fora do alcance do JavaScript e política de conteúdo restritiva |
| RNF07 | **Manutenção:** sem framework, com classes pequenas, SOLID e orientação a objetos |
| RNF08 | **Navegadores:** versões atuais de Chrome, Edge, Firefox e Safari |

### De ambiente

- A API rodando (por padrão na porta 8080).
- Um servidor de arquivos estáticos. No computador, a extensão **Live Server** do VS Code.
- Não há instalação de pacotes nem compilação.

## Perfis e permissões

Os perfis se somam: quem é da equipe de atendimento também pode coordenar, e administradores fazem tudo o que o atendimento faz.

| Ação | Colaborador | Atendente | Coordenador | Administrador |
| --- | :---: | :---: | :---: | :---: |
| Abrir e acompanhar os próprios chamados | sim | sim | sim | sim |
| Ver a fila e assumir chamados | não | sim | só se também atender | sim |
| Assumir um chamado que abriu | não | não | só se também atender | sim |
| Ver chamados do próprio setor, painel e métricas | não | não | sim | sim |
| Ver chamados de todos os setores | não | não | não | sim |
| Abrir chamado em nome de outro setor | não | não | não | sim |
| Usuários, aprovações e categorias | não | não | não | sim |

**Telas sem login:** entrar, código de verificação, criar conta, confirmar e-mail e esqueci a senha.

A API confere todas as permissões. O front só esconde o que a pessoa não pode usar.

## Regras de negócio

As regras abaixo são aplicadas pela API. O front as repete para orientar a pessoa antes do envio.

### Conta e acesso

- A senha tem de 8 a 72 caracteres, com ao menos uma letra e um número.
- O CPF é validado pelos dígitos verificadores e aparece mascarado na administração.
- O código de confirmação do cadastro vale 10 minutos. Cadastros não confirmados em 24 horas são descartados.
- O código de login vale 5 minutos.
- Cinco senhas erradas bloqueiam a conta. Só um administrador libera, gerando uma senha temporária.
- A verificação em duas etapas é obrigatória para administradores.
- Um navegador confiável dispensa o código por 30 dias.
- Trocar ou redefinir a senha encerra as outras sessões e remove os navegadores confiáveis.
- Trocar o e-mail de uma conta encerra as sessões dela, porque o e-mail é o login.
- A resposta de "esqueci a senha" é a mesma, exista a conta ou não.

### Departamentos e equipe de atendimento

- Entrar na equipe de atendimento depende da aprovação de um administrador. Até lá, a conta fica no departamento Geral e já pode abrir chamados.
- Quem é recusado continua no Geral e pode pedir de novo.
- Só contas da equipe de atendimento podem virar administradoras.

### Chamados

- Situações: **Aberto** (na fila), **Em andamento** (assumido) e **Encerrado** (com resolução).
- Prioridades, da menor para a maior, de 1 a 4. A fila ordena por prioridade e, no empate, pelo mais antigo.
- Limites: título com 120 caracteres, descrição e mensagem com 5000, resolução com 2000.
- A edição só é possível enquanto ninguém assumiu o chamado.
- Encerrar exige contar o que foi feito.
- Reabrir é possível em até 7 dias, no máximo 3 vezes, com um motivo de 10 a 1000 caracteres.
- Só o solicitante e o responsável escrevem na conversa. Ela é guardada cifrada e fica somente para leitura após o encerramento.

### Contas desativadas

- Desativar bloqueia o login, encerra as sessões e devolve à fila os chamados em atendimento.
- Somente uma conta desativada pode ser reativada ou anonimizada.
- Anonimizar apaga nome, CPF e e-mail, sem volta. Os chamados continuam no histórico.
- Arquivar uma categoria a tira do formulário. Chamados antigos continuam com ela.

## Regras de interface

Valem para qualquer mudança neste projeto.

1. **Celular em primeiro lugar.** Nada de rolagem lateral. A janela não rola: só o conteúdo (e o menu lateral, se não couber).
2. **Botões acumulados viram menu** de três pontinhos, que abre uma janela com a lista de opções.
3. **Uma janela só.** Nunca uma janela sobre outra: o conteúdo atual desliza e esmaece, e o próximo entra na mesma janela.
4. **Menus no celular ocupam a largura toda.** O principal é uma gaveta que sobe do rodapé.
5. **Busca no celular** é um ícone de lupa que abre um campo sobre um fundo escurecido e borrado.
6. **Filtros** são ícones simples, sem fundo e sem borda. O funil abre a janela; ordem e período têm ícone próprio.
7. **Botões:** azul para a ação principal, vermelho para ação destrutiva, cinza com texto escuro para as demais. Sem botões só de contorno.
8. **Avisos:** sucesso em verde e falha em vermelho, com texto branco; neutros em escuro.
9. **Carregamento:** esqueleto com brilho da esquerda para a direita na primeira carga, giro no botão que foi tocado, lista esmaecida com giro ao recarregar e barra no topo enquanto algo é salvo.
10. **Heurísticas de Nielsen:**

| Heurística | Exemplo no sistema |
| --- | --- |
| Visibilidade do status | Horário da última atualização, giros e avisos |
| Correspondência com o mundo real | Textos em português do dia a dia, datas e horas locais |
| Controle e liberdade | Voltar, cancelar e Esc em todas as janelas |
| Consistência e padrões | Mesmos componentes, cores e posições |
| Prevenção de erros | Validação antes do envio e confirmação em ações sérias |
| Reconhecimento em vez de memorização | Rótulos visíveis e filtros ativos à vista |
| Eficiência | Atalhos `/`, `Esc` e `Ctrl + Enter` |
| Design minimalista | Só o necessário em cada tela |
| Recuperação de erros | Mensagem no campo com erro e "Tentar de novo" |
| Ajuda e documentação | Ícone de ajuda em todas as telas com login |

## Publicação na Vercel

1. Publique a API primeiro e copie o endereço dela.
2. Crie um projeto na Vercel apontando para este repositório. O `vercel.json` já define tudo: não escolha framework, e não há build.
3. Em **Settings > Environment Variables**, cadastre `API_URL` com o endereço da API, sem barra no fim.
4. Publique. Se mudar a variável, publique de novo.
5. No projeto da **API**, use o endereço deste front em `FRONT_BASE_URL` (vai nos links dos e-mails) e deixe `COOKIE_PATH_PREFIX` vazia.

Publicado, o navegador só fala com o endereço do front: o `vercel.json` repassa `/api` e `/auth` para a API.

### Conferir depois da primeira publicação

Estes pontos dependem da Vercel e ainda não foram testados nela.

- **Endereços das telas:** abra `/#/fila` e atualize a página; abra também `/usuarios` (é o link do e-mail de conta bloqueada), que deve virar `/#/usuarios`.
- **Cabeçalhos de segurança:** nas ferramentas do navegador, aba Rede, a página deve responder com `Content-Security-Policy`.
- **Login e renovação da sessão:** entre, espere mais de 15 minutos e continue usando. Se cair no login, os cookies de `/auth` não estão voltando.
- **Limite de tentativas por IP:** como a API fica atrás do repasse, ela pode enxergar o IP da Vercel em vez do IP de quem acessa. Confira no log da API.
- **Cache:** as respostas de `/api` não podem vir do cache.

## Arquitetura

```
index.html       página única
config.json      configuração das telas
css/             tokens, base, componentes e telas
js/
  main.js        carrega a configuração e inicia o App
  app.js         monta os serviços, protege as rotas e troca as telas
  core/          utilidades sem estado (DOM, datas, validação, regras, ícones)
  api/           HttpClient (rede, renovação de sessão, erros) e um objeto por área da API
  services/      sessão, catálogos, consulta periódica e notificações
  ui/            componentes reutilizáveis (janela, formulário, tabela, filtros, busca…)
  views/         uma classe por tela
  router/        endereços e permissões
```

Os pontos principais:

- **Telas:** cada uma estende `View` e implementa `render()`. Ao sair dela, `signal` é abortado e os ouvintes e consultas param.
- **`DataRegion`:** todo trecho que vem do servidor passa por ela, que cuida do esqueleto, do erro, do "Tentar de novo" e da atualização sem redesenhar o que não mudou.
- **`Modal`:** a única janela do sistema, com uma pilha de telas.
- **`HttpClient`:** o único ponto que fala com a rede. Renova a sessão uma vez quando o acesso vence.
- **`Poller`:** substitui o tempo real. Pausa com a aba escondida; na volta, só consulta se já passaram 30 segundos.

### Quantas consultas são feitas

- Cada tela busca só o que mostra. As opções dos filtros são buscadas quando o funil é aberto.
- Leituras iguais feitas ao mesmo tempo viram uma só, e a resposta é reaproveitada por 3 segundos. Gravar ou tocar em "Atualizar agora" descarta o que estava guardado.
- Os contadores do menu e os avisos são consultados 1,5 segundo depois da primeira tela.
- O painel ao vivo busca o resumo a cada minuto e refaz os detalhes quando os totais mudam, ou a cada 5 minutos.

### Endereços

No navegador, a tela vai depois do `#`: `/fila` é aberta em `/#/fila`.

| Endereço | Tela | Quem acessa |
| --- | --- | --- |
| `/` | Início | Logados |
| `/notificacoes`, `/perfil` | Notificações, meu perfil | Logados |
| `/chamados`, `/chamados/novo`, `/chamados/:id` | Meus chamados, novo, detalhe | Logados |
| `/fila`, `/atendimentos` | Fila, meus atendimentos | Atendimento e administração |
| `/todos-os-chamados`, `/painel-ao-vivo`, `/metricas` | Acompanhamento | Coordenação e administração |
| `/usuarios`, `/aprovacoes`, `/categorias` | Administração | Administração |
| `/login`, `/login/codigo`, `/criar-conta`, `/confirmar-email`, `/esqueci-senha` | Acesso | Quem não entrou |
| `/criar-senha` | Nova senha obrigatória | Quem usa senha temporária |

## API consumida

Publicado, as rotas de `/auth` são chamadas como estão e as demais recebem o prefixo `/api`, que o repasse remove. No computador, todas vão direto à API, sem prefixo. Corpos, respostas e erros estão documentados no repositório `central-desk-api-node`.

| Área | Rotas |
| --- | --- |
| Acesso | `POST /auth/login`, `/auth/login/tfa`, `/auth/login/tfa/resend`, `/auth/register`, `/auth/email/verify`, `/auth/email/resend`, `/auth/password/forgot`, `/auth/password/reset`, `/auth/refresh`, `/auth/logout` |
| Minha conta | `GET` `PUT` `DELETE /users/me` · `PATCH /users/me/password` · `POST /users/me/password/code` |
| Duas etapas e navegadores | `GET` `PUT /users/me/two-factor` · `POST /users/me/two-factor/code` · `GET` `DELETE /users/me/trusted-devices` · `DELETE /users/me/trusted-devices/{id}` |
| Catálogos | `GET /departments`, `/priorities`, `/categories`, `/categories/usage` · `POST /categories` · `PATCH` `DELETE /categories/{id}` |
| Listas de chamados | `GET /tickets/mine`, `/tickets/queue`, `/tickets/queue/count`, `/tickets/assigned`, `/tickets/assignees`, `/tickets/overview`, `/tickets/overview/assignees`, `/tickets/export` |
| Chamado | `POST /tickets` · `GET` `PUT /tickets/{id}` · `PATCH /tickets/{id}/assign`, `/close`, `/reassign`, `/reopen` · `GET` `POST /tickets/{id}/comments` |
| Métricas | `GET /dashboard/metrics` |
| Usuários | `GET /users`, `/users/{id}` · `PUT /users/{id}`, `/users/{id}/privilege`, `/users/{id}/password-reset` · `PATCH /users/{id}/deactivate`, `/reactivate`, `/anonymize` |
| Pedidos de entrada | `GET /department-requests` · `PATCH /department-requests/{id}/approve`, `/reject` |

Os erros seguem o formato `problem+json`: `detail` vira a mensagem da tela, `errors` marca os campos e `code` identifica casos como conta bloqueada ou e-mail não confirmado.

## Segurança

- Os tokens ficam em cookies `HttpOnly`; o JavaScript não os lê.
- O cookie de renovação tem `Path=/auth`, por isso essas rotas não passam por `/api`.
- Texto vindo de usuários entra como texto, nunca como HTML.
- A política de conteúdo (CSP) só permite scripts deste site. Não use `style=""` no HTML: estilos dinâmicos são aplicados pelo CSSOM, como faz a função `el`.
- O navegador guarda apenas rascunhos (chamado e mensagem).
- Encontrou uma falha? Avise a pessoa mantenedora em particular, sem abrir uma issue pública.

## Contribuindo

### Antes de começar

1. Abra uma issue descrevendo o problema ou a ideia, para combinar a solução.
2. Faça um fork (ou um branch, se tiver acesso) a partir de `main`.
3. Suba a API e abra o front com o Live Server.

### Branches e commits

- Branches: `feat/nome-curto`, `fix/nome-curto`, `docs/nome-curto`.
- Commits no padrão [Conventional Commits](https://www.conventionalcommits.org/pt-br/), em português: `fix: corrige o foco ao fechar a janela`.

### Padrões de código

- SOLID e orientação a objetos; uma responsabilidade por classe.
- JavaScript sem ponto e vírgula e com aspas simples.
- `// @ts-check` e comentários JSDoc onde o tipo ajuda. Comentários explicam o motivo, não o óbvio.
- Nomes de código em inglês; textos das telas e comentários em português.
- Cores, medidas e tempos vêm de `css/tokens.css`.
- Nenhuma dependência de produção sem combinar antes.

### Criando uma tela

1. Crie a classe em `js/views/`, estendendo `View`.
2. Use `this.header()`, `this.region()` e `this.live()`.
3. Acrescente a rota em `router/routes.js` e, se for o caso, o item de menu em `ui/Shell.js`.
4. Reaproveite os componentes de `ui/` antes de criar outro.

### Antes de abrir o pull request

Este repositório ainda não tem testes automatizados. Confira à mão:

- [ ] Funciona no celular (320 e 360 px) e no computador, sem rolagem lateral
- [ ] Nenhuma janela abre sobre outra
- [ ] Carregamento, lista vazia e erro têm retorno visível
- [ ] Dá para usar só com o teclado
- [ ] Os perfis afetados foram testados
- [ ] Este README foi atualizado, se algo mudou

No pull request, descreva o que mudou, por quê e como testar. Inclua imagens quando a tela mudar.

## Limites conhecidos

- As notificações existem só enquanto a aba está aberta; a API não as guarda.
- O quadro "Agora há pouco" do painel é deduzido da diferença entre duas consultas.
- O histórico de aprovações mostra só o que foi decidido na visita atual.
- Anexos (PDF e fotos) ficam para uma próxima versão.
- Os testes foram feitos no Chrome. Firefox, Edge e Safari ainda precisam ser conferidos.

## Licença e autoria

Desenvolvido por **Abraão Filipi dos Santos**. Distribuído sob a licença [MIT](LICENSE).
