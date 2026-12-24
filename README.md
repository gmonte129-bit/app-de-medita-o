# Refúgio

Aplicativo web/PWA de meditação bíblica, oração e diário pessoal.

## Desenvolvimento

Requisitos: Bun 1.x, Node.js 22+ e acesso ao projeto Supabase.

```sh
bun install --frozen-lockfile
bun run dev
```

Verificação local:

```sh
bun run build
bun run typecheck
bun run test
bun run lint
```

O build gera automaticamente `src/routeTree.gen.ts`. Não edite esse arquivo manualmente.

## Bíblia Livre (BLIVRE)

O app usa a tradução oficial Bíblia Livre. A fonte primária e a atribuição estão documentadas em [BIBLE-LICENSE.md](./BIBLE-LICENSE.md).

Para validar o importador sem gravar dados:

```sh
bun run import:bible
```

Para consultar a completude do banco sem alterar dados, configure as mesmas credenciais e execute `bun run import:bible --check-db`. Para importar/atualizar somente se houver livros, versículos ou textos divergentes, configure `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` no ambiente seguro e execute:

```sh
bun run import:bible --apply
```

O script faz upsert por livro/capítulo/versículo, atualiza o texto para a edição TR oficial e preserva os IDs já usados pelas meditações. Ao final, compara todas as referências e textos importados com a fonte, além de verificar os 66 livros. Também existe o workflow manual **Import and verify Bíblia Livre** em GitHub Actions; ele requer os mesmos dois GitHub Actions Secrets.

## Notificações push

O código inclui service worker, inscrição autenticada por dispositivo, envio na Edge Function e deduplicação por lembrete/dispositivo/dia local. Os horários são calculados no fuso IANA de cada dispositivo.

### 1. Aplicar o esquema

```sh
supabase link --project-ref mxiipzsmwaftvngyncbr
supabase db push
```

A migração cria `push_subscriptions` e `push_deliveries`, com RLS e acesso administrativo apenas para o despachante.

### 2. Gerar chaves VAPID

```sh
npx --yes web-push generate-vapid-keys
```

Configure os valores sem os colocar no Git:
- `VAPID_PUBLIC_KEY`: chave pública no ambiente de servidor do app e nas Edge Function Secrets.
- `VAPID_PRIVATE_KEY`: somente nas Edge Function Secrets do Supabase.
- `VAPID_SUBJECT`: contato de suporte no formato `mailto:...`.
- `PUSH_CRON_SECRET`: segredo aleatório forte, igual no Supabase Edge Function Secrets e no Supabase Vault.

No Supabase, isso pode ser feito pela CLI ou pelo workflow manual **Deploy Supabase push service**, que usa os GitHub Actions Secrets `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` e `PUSH_CRON_SECRET` para registrar os segredos e publicar a Edge Function.

No ambiente de servidor que hospeda o TanStack Start, configure também `VAPID_PUBLIC_KEY`. Essa chave é pública; a chave privada nunca deve ser incluída no app web ou no Git.

### 3. Agendar o envio

No SQL Editor do Supabase, crie os dois segredos do Vault usando o URL real do projeto e o mesmo segredo configurado em `PUSH_CRON_SECRET`:

```sql
select vault.create_secret('https://<PROJECT_REF>.supabase.co/functions/v1/send-prayer-pushes', 'refugio_push_url');
select vault.create_secret('<PUSH_CRON_SECRET>', 'refugio_push_cron_secret');
```

Depois execute [supabase/sql/schedule-prayer-pushes.sql](./supabase/sql/schedule-prayer-pushes.sql). O job chama a Edge Function a cada minuto. A função valida o segredo, respeita o fuso de cada dispositivo, tenta novamente falhas transitórias e remove inscrições expiradas. Antes da publicação, `bun run check:push` confirma que as tabelas e a Edge Function existem.

### 4. Testar em produção

1. Publique o app em HTTPS.
2. Entre em uma conta com consentimento aceito.
3. Em Ajustes, ative notificações neste dispositivo.
4. Cadastre um lembrete para alguns minutos à frente e inclua o dia da semana atual.
5. Feche a aba e aguarde a notificação.
6. Confira a execução da Edge Function e a tabela `push_deliveries`.

## Publicar o app no Cloudflare Workers

O build deste repositório usa o preset Cloudflare do Nitro. Para publicar a branch `main`:

1. Configure os GitHub Actions Secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` e `PUSH_CRON_SECRET` (o mesmo segredo do Supabase Edge/Vault). Para os workflows de migração e deploy da Edge Function, configure também `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` e `VAPID_SUBJECT`.
2. No ambiente do Worker, configure os valores de runtime `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `LOVABLE_API_KEY` e `VAPID_PUBLIC_KEY`. Configure também `SUPABASE_SERVICE_ROLE_KEY` somente se alguma função administrativa do servidor for habilitada.
3. Em GitHub Actions, execute **Publish Refúgio to Cloudflare Workers** e marque a confirmação de publicação.
4. Associe o domínio definitivo ao Worker no Cloudflare e valide login, consentimento, meditação, imagens, diário e notificações.

O workflow é manual e exige confirmação explícita; ele não publica automaticamente a cada commit. As chaves privadas VAPID e a service-role key nunca devem ser adicionadas ao código ou a variáveis `VITE_*`.

## Publicação

O workflow **CI** executa build de produção, TypeScript, testes e lint em cada PR para `main`. O workflow de importação da Bíblia é manual e exige credenciais protegidas.

A publicação do site ainda depende do ambiente de hospedagem configurado para este projeto. Não coloque service-role keys, VAPID private keys, senhas de banco ou tokens em arquivos versionados.
