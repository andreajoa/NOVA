# NOVA → NexaCloud: estado real verificado em 15/11/2026

## Objetivo definido pelo proprietário
Publicar NOVA **no NexaCloud**, totalmente independente da Vercel, usando o **domínio real novvideos.online**. Manter todas as funcionalidades existentes, não comprometer outros projetos e não ativar gastos sem autorização.

## Onde o Codex parou
Worktree isolada: `/Users/andrealmeida/nova-nexacloud`.
Branch: `nexacloud-deploy`, sincronizada com `origin/nexacloud-deploy`, sem mudanças locais no momento da auditoria.
Commits:
- `17d396f`: variáveis de configuração Cloudflare por projeto
- `d154dd3`: workflow `.github/workflows/nexacloud.yml` para envio de um contêiner Next.js ao NexaCloud
- `790d2c1`: workflow `.github/workflows/nova-transfer-worker.yml` para criptografar a credencial do worker e gerar artifact
Nenhuma mudança na árvore `~/NOVA` (branch principal local antiga), e a árvore `~/NexaCloud` possui muitas mudanças preexistentes de terceiros: não usar git reset/clean, não tocar nesses arquivos.

## O que já funcionou — fatos comprovados
- Run GitHub Actions `43704580280`, concluído com sucesso: https://github.com/andreajoa/NOVA/actions/runs/43704580280
- Construção Next.js incluindo rotas dinâmicas; envio de imagem de aproximadamente 846,1 MB; status registrado como `Live`.
- Deployment ID no log: `b5a04a81-095f-4265-8e8b-26086af3f21a`.
- URL de produção NexaCloud `https://nova.nexaclouds.online/` retornou HTTP 200; título `Nova AI Video Studio`, Next.js SSR, `x-nexacloud: server`.
- `/pricing` e `/sign-in` retornaram HTTP 200 sem sessão.
- Deploy desta branch é real, NÃO apenas workflow inicial nem site estático.
- Workflow de transferência criptografada `43704580346`, sucesso, artifact `nova-worker-sealed` disponível até 2026-11-16 10:32 UTC (~07:32 de Brasília). Esse artifact é apenas um segredo selado; **não existe no workflow evidência de importação automática da credencial ao NexaCloud**. Não exibir sua senha/chave, não comitar artefatos de segredo.

## O que NÃO está comprovado / pendências para go-live
1. **Domínio verdadeiro não migrado.** Cloudflare correto acessível no Chrome: workspace Novavideoai@proton.me, zona `novvideos.online`. DNS atual:
   - `novvideos.online`: A `76.76.21.21`, antigo destino Vercel.
   - `www.novvideos.online`: CNAME `d39a9d0180102ee2.vercel-dns-017.com`.
   - `https://novvideos.online/`: HTTP 402 (Vercel).
   - `https://www.novvideos.online/`: HTTP 402 (Vercel).
   - NÃO alterar registros MX, TXT (SPF/DKIM), CNAME Clerk `accounts`, `clerk`, `clkmail`, nem registros de e-mail/serviços.
2. **NexaCloud custom domain:** no código `edge/control/src/customer-domains.ts`, target indicado: `cname.nexaclouds.online`. Mas registro de domínio no projeto NexaCloud + emissão de SSL + Worker route para hostname ainda não estão confirmados. A troca DNS não deve ocorrer sem essa validação.
3. **Autenticação:** GET anônimo a `/dashboard`, `/api/generate`, `/api/me/credits`, `/api/projects` respondeu 404, mas com `x-clerk-auth-status: signed-out` e `x-clerk-auth-reason: protect-rewrite, session-token-and-uat-missing`. O middleware `src/middleware.ts` aplica `auth.protect()` em rotas privadas, portanto esses 404s **não provam que o dashboard ou as APIs estejam quebrados**. Testar com login legítimo e verificação de sessão/Clerk.
4. **Configuração privada**: confirmar NO PAINEL AUTENTICADO do NexaCloud as variáveis `NOVA_CF_*`, `CLERK_*`, `NEXT_PUBLIC_CLERK_*`, `NOVA_VIDEO_*`, `NOVA_APP_URL` (sem revelar valores). O app faz chamadas às APIs Cloudflare D1/R2/Workers AI; não concluir que bancos/armazenamento ou geradores funcionam só porque o servidor responde.
5. **Painel do NexaCloud**: `https://app.nexaclouds.online/projects` foi redirecionado para `/account`, com opções Continue with Google / GitHub, Sign in. Requer sessão de proprietário para verificar o vínculo de domínio e variáveis. Não contornar login nem acessar contas erradas.
6. **Custos**: não gerar vídeos ou imagens com custo sem autorização; Modal em outra tarefa estava pausada, não tentar reativá-la automaticamente.

## Próximos passos, na ordem segura
1. Entrar no NexaCloud com a conta autorizada do proprietário e abrir projeto `nova`. Conferir runtime do deploy `b5a04a81-095f-4265-8e8b-26086af3f21a`, logs e variáveis **somente nomes/estado**. Validar os registros de segredo necessários.
2. Se credential worker estiver faltando, recuperar/importar de forma segura e auditável. O artifact criptografado `nova-worker-sealed` do Actions expira em **16/11/2026 às 07:32 BRT**. Não fazer download/decifrar com chave desconhecida nem mostrar segredo na conversa.
3. Autenticar usuário de teste em `https://nova.nexaclouds.online` e testar Clerk, dashboard, D1, R2 e endpoints sem tarefas pagas. Resolver falhas demonstradas por logs.
4. No NexaCloud, adicionar `www.novvideos.online` (e apex `novvideos.online` ou redirecionamento seguro), verificar limites de plano, custom hostname Cloudflare for SaaS e SSL. Só após instruções exatas de DNS e confirmação dos checks, alterar registros A/CNAME antigos da Vercel na zona correta. Considerar Cloudflare orange-to-orange / DNS-only, de acordo com instruções SaaS.
5. Conferir headers, certificado, hostname, HTTP 200 e rota autenticada no domínio final, bem como webhooks, Clerk, URLs internas, R2 e pagamentos. Redirecionar o domínio secundário para o principal quando pronto, sem quebrar e-mail nem outras zonas.
6. Registrar o resultado de cada etapa e evidências. Não afirmar migração concluída enquanto `novvideos.online` ainda retornar 402 ou apontar para Vercel.

## Regras de segurança e continuidade
- NÃO mudar serviços do NexaCloud principal, outras marcas ou recursos Cloudflare não relacionados ao NOVA.
- Não usar Vercel para novo deploy; os DNS antigos são apenas estado a ser migrado quando seguro.
- Não expor tokens, credenciais, arquivos secretos ou conteúdo de sessão.
- Manter branch/worktree isolada. GitHub push na branch `nexacloud-deploy` dispara CI/CD e *novo deploy*; não fazer push acidental.
- Relatar status real. `Build succeeded` não significa `OAuth/D1/R2/video services validated`.

*Auditoria de leitura feita em 15/11/2026, aproximadamente 07:38–08:00 BRT. Nenhuma alteração DNS, credencial, deploy ou serviço de produção foi feita nessa auditoria.*
