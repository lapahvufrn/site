# Site do LaPaHV no Cloudflare

Site do Laboratório de Parasitologia Humana e Veterinária (UFRN), pronto para o **Cloudflare Pages**, com área administrativa própria. Todos os textos, fotos, fichas de parasitos, quiz, plataformas e o mapa são editáveis pelo navegador, sem mexer no código.

## Como funciona

| Parte | O que usa | Custo |
|---|---|---|
| Site | Cloudflare Pages (pasta `public/`) | Gratuito |
| Login da administração | Cloudflare Access: quem está na lista recebe um código por e-mail | Gratuito até 50 pessoas |
| Textos e listas editados | Cloudflare KV (`CONTEUDO`) | Gratuito no uso normal |
| Fotos enviadas pelo painel | Cloudflare R2 (`FOTOS`) | Gratuito até 10 GB |
| Gravação | Funções em `functions/` | Gratuito |

O endereço `/admin/` fica atrás do Cloudflare Access. As funções em `functions/admin/` conferem de novo a assinatura do login antes de gravar qualquer coisa. Quem não está na lista só consegue ver o site.

## Pastas

```
public/              o site (HTML, JS, fotos, dados do mapa)
  admin/index.html   página que o Access protege; depois do login volta para /#admin
  vendor/            DOMPurify (limpa o texto salvo antes de mostrar)
functions/
  api/conteudo.js    entrega o conteúdo editado a todos os visitantes
  fotos/[[path]].js  entrega as fotos enviadas pelo painel
  admin/_middleware.js   confere o login do Access
  admin/api/[[path]].js  grava textos, listas e fotos
```

## Passo a passo da instalação (uma vez só, sem terminal)

### 1. Subir os arquivos para o GitHub

1. Crie uma conta em github.com, se ainda não tiver.
2. Clique em **New repository**, dê o nome `lapahv-site`, marque **Private** se preferir e crie.
3. Na página do repositório vazio, clique em **uploading an existing file** e arraste **o conteúdo** desta pasta (as pastas `public` e `functions` e os arquivos soltos), não a pasta inteira. Clique em **Commit changes**.

Confira se no repositório aparecem `public/` e `functions/` logo na primeira tela.

### 2. Criar onde o conteúdo e as fotos ficam guardados

No painel do Cloudflare (dash.cloudflare.com):

1. **Storage & Databases › KV › Create**: nome `CONTEUDO`.
2. **R2 Object Storage › Create bucket**: nome `lapahv-fotos`. (Na primeira vez o R2 pede para ativar o serviço; o plano gratuito basta, mas pode pedir um cartão como garantia.)

### 3. Criar o site ligado ao GitHub

1. **Workers & Pages › Create › Pages › Connect to Git**.
2. Autorize o GitHub e escolha o repositório `lapahv-site`.
3. Em **Build settings**:
   - **Framework preset:** None
   - **Build command:** deixe vazio
   - **Build output directory:** `public`
4. Clique em **Save and Deploy**. No fim aparece o endereço, algo como `https://lapahv-site.pages.dev`.

### 4. Ligar o conteúdo e as fotos ao site

No projeto `lapahv-site`, vá em **Settings › Bindings › Add**:

- **KV namespace:** nome da variável `CONTEUDO`, escolha o KV `CONTEUDO`.
- **R2 bucket:** nome da variável `FOTOS`, escolha o bucket `lapahv-fotos`.

Use exatamente esses nomes de variável, em maiúsculas.

### 5. Login da administração (Cloudflare Access)

1. No painel, abra **Zero Trust**. Na primeira vez, escolha um nome para o time (por exemplo `lapahv`) e o plano **Free**. O endereço do time fica `lapahv.cloudflareaccess.com`.
2. **Access › Applications › Add an application › Self-hosted**.
3. Em **Application domain**, coloque o endereço do site (por exemplo `lapahv-site.pages.dev`) e, em **Path**, `admin`. Se tiver domínio próprio, adicione uma segunda linha igual com ele.
4. Em **Policies**, crie uma política **Allow** com a regra **Emails** e digite os e-mails de quem pode administrar.
5. Em **Login methods**, deixe **One-time PIN** ligado (código por e-mail).
6. Salve. Na página da aplicação, copie o **Application Audience (AUD) Tag**.

### 6. Ligar o login ao site

No projeto `lapahv-site`, vá em **Settings › Variables and Secrets › Add** e crie três variáveis do tipo texto:

| Nome | Valor |
|---|---|
| `TEAM_DOMAIN` | o endereço do time, sem `https://` (ex.: `lapahv.cloudflareaccess.com`) |
| `POLICY_AUD` | o AUD copiado no passo anterior |
| `ADMINS` | opcional: os mesmos e-mails, separados por vírgula |

### 7. Publicar de novo e testar

1. Em **Deployments**, abra o último e clique em **Retry deployment** (as ligações e variáveis só valem num deploy novo).
2. Abra o site, clique em **Área administrativa** no rodapé e em **Entrar com meu e-mail**.
3. Digite um e-mail da lista e o código que chegar. O site volta para a área administrativa com o seu e-mail no topo.

Daqui para frente, qualquer arquivo que você trocar no GitHub publica o site sozinho. O que for editado pelo painel fica guardado no Cloudflare e não depende do GitHub.

## Usando a área administrativa

- **Editar a página:** todo texto e foto ganha um contorno pontilhado. Clique e escreva; salva sozinho ao sair do campo. Numa foto, clique para enviar outra. Com o cursor num link, aparece o campo do endereço.
- **Fichas, Quiz, Plataformas e Mapa:** listas com adicionar, apagar, subir/descer e **Salvar alterações**.
- **Visão geral:** lista do que foi mudado, com **Voltar ao original** em cada item.
- **Cópia de segurança:** copia todas as alterações num texto para guardar, e restaura depois.
- **Quem pode editar:** a lista de e-mails da política do Access (passo 4). Para dar ou tirar acesso, edite essa lista.

Os visitantes veem as mudanças em até um minuto.

## Pendências de conteúdo

- Os locais das ações no mapa são exemplos (o aviso amarelo continua na página até serem trocados pelo painel).
- "Como levar o LaPaHV" tem uma nota "A confirmar" sobre custo e antecedência da visita.
- A página de Extensão ainda descreve o segundo projeto com o nome antigo.
