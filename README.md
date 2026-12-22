# Smart Food

[Acessar o Smart Food](https://smart-food-diotto.vercel.app/) · [Testar com dados fictícios](https://smart-food-diotto.vercel.app/demo/pedidos)

O restaurante publica um cardápio, recebe pedidos e informa o andamento ao cliente. O cliente escolhe a forma de pagamento na entrega. O aplicativo não processa cobranças online.

## Primeiros passos

1. Abra **Entrar** e selecione **Criar conta**. Cadastre o restaurante, o cardápio e as zonas de entrega.
2. Use **Abrir cardápio público** no painel e compartilhe o endereço com os clientes.
3. Acesse **Pedidos** para mover cada comanda até a entrega. O cliente consulta o andamento pelo link individual recebido no final do pedido.

O ambiente publicado permite cadastro sem confirmação de e-mail. A recuperação por e-mail precisa de SMTP configurado. A tela Equipe lista os acessos existentes. Os dados da demonstração ficam separados das contas.

## Desenvolvimento

Use Node.js 22.12 ou posterior. Execute `npm ci` e configure `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` em `.env.local`. Utilize apenas a chave publicável no cliente.

Em um projeto Supabase **novo e vazio**, execute `supabase/bootstrap.sql` uma única vez pelo editor SQL. Em uma instalação que já recebeu a migração de junho de 2026, aplique somente a migração incremental de dezembro após conferir o estado do banco e o backup. O histórico de maio contém uma reconstrução destrutiva de tabelas que não deve ser reaplicada.

| Comando | Função |
| --- | --- |
| `npm run dev` | Ambiente de desenvolvimento com TanStack Start |
| `npm test` | Fluxo da cozinha e testes de isolamento e preços em PostgreSQL local |
| `npm run build:app` | Cliente completo em `dist/app` |
| `npm run build:demo` | Demonstração independente em `dist/demo` |
| `npm run build` | Build alternativo com Nitro |

## Publicação

No Coolify, use o Dockerfile na raiz e a porta 80. Defina as duas variáveis públicas como argumentos de build. O Nginx serve as rotas do aplicativo e responde em `/health`. Na Vercel, publique o conteúdo de `dist/app` com `app-site/vercel.json`. Mantenha o Site URL do Supabase alinhado com o domínio em uso.

As funções de pedido consultam preços, disponibilidade, adicionais e frete no banco. O acesso público é limitado ao cardápio, à criação de pedidos e à consulta por token. A primeira conta não recebe acesso administrativo global.

## Licença

Projeto pessoal de Nicolas Renz. Entre em contato antes de reutilizar em produção.
