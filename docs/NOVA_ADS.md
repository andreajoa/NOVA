# NOVA Ads

O site de produção usa a branch nexacloud-deploy. O dashboard autenticado fica em /dashboard/ads. O estúdio continua em /dashboard/ad-engine. A página inicial e /pricing explicam a assinatura. A análise de produto, a criação e a gestão exigem pagamento. O proprietário mantém acesso administrativo.

## Assinatura NOVA Ads

A venda fica desativada por padrão. NOVA_ADS_CHECKOUT=enabled abre o checkout. Antes de abrir, validar o pagamento em ambiente de teste, a comunicação da renovação e o acesso de terceiros na Meta. O item inicial é pago imediatamente e cobre 14, 28 ou 56 dias. A Stripe adia apenas a recorrência de US$ 79,95 via trial_period_days. O estado trialing sozinho não libera a conta. A fatura inicial precisa estar paga no valor da oferta. O middleware e o cron verificam a janela da fatura em video_subscription_cycles. Preservar os vínculos dos assinantes antigos.

Ao fim do acesso a gestão para. Campanhas ativas na Meta podem continuar gastando até que o titular as pause. A assinatura não recarrega saldo de mídia.

## Verificação

- Execute `npx tsc --noEmit` e `npm run test:ads` com Node 22.13+ ou 24. Os testes usam SQLite em memória, com respostas simuladas da Meta, Google Ads, Shopify, Clerk e D1. A suíte bloqueia chamadas de rede das rotas testadas. Inclui falhas de autorização, duplicação de pedidos, erros de validação, campanhas pausadas, fila de MP4 e medição da prévia. O painel do proprietário em /painel exibe sessões distintas por etapa.
- Confira a oferta em português e inglês com a venda fechada e aberta em teste. Valide a recusa de planos antigos, fatura de valor zero, expiração, renovação e troca da conta de anúncios.
- Confira o último build do NexaCloud. Os avisos Missing identificam integrações ainda sem configuração. Configure os valores no projeto nova, sem registrá-los no Git. Preserve o segredo usado para cifrar as conexões.
- Use uma conta de teste para validar o envio pausado. Nunca ative campanhas para um teste técnico.

## Conexões

Em produção, os callbacks mantêm o domínio usado para iniciar a conexão. Registre os três endereços abaixo com e sem www nos respectivos aplicativos. Em outros ambientes configure NEXT_PUBLIC_APP_URL.

- Meta usa META_APP_ID e META_APP_SECRET. Callback em https://novvideos.online/api/ad-engine/meta/callback. O acesso de terceiros depende da aprovação das permissões solicitadas. A criação usa um conjunto com público amplo e país, fora de categorias especiais. WhatsApp e agendamentos medem cliques em links. Compras e cadastros usam pixel. Anúncio, conjunto e campanha começam pausados. Uma falha de transporte com resultado incerto bloqueia repetição. Confira o recurso no Gerenciador antes de reconciliar o ID em nova_ads.state.
- Google Ads usa GOOGLE_ADS_CLIENT_ID, GOOGLE_ADS_CLIENT_SECRET e GOOGLE_ADS_DEVELOPER_TOKEN. Callback em https://novvideos.online/api/ads/google. GOOGLE_ADS_VERSION permite ajustar a versão. Para uma conta com acesso direto, consulte os resultados e valide a campanha Search em rascunho. O painel faz consulta manual. O piloto automático é exclusivo da Meta.
- Shopify com token funciona sem aplicativo global da NOVA em /dashboard/ad-engine?tab=products e em NOVA Ads → Conexões. Informe loja.myshopify.com ou https://admin.shopify.com/store/loja e o token Admin API do app instalado na loja. A permissão read_products permite importar produtos ativos em lotes de até 500. Atualizar o catálogo mantém os produtos anteriores. O botão Importar vendas exige read_orders e acesso à jornada do cliente. Conta pedidos pagos com nova_id da última ou primeira visita, usa a data de processamento e ignora pedidos de teste e duplicados. As importações são manuais. Tokens de 24 horas precisam ser substituídos pelo titular. Desconectar remove a credencial da NOVA e mantém as importações. A revogação na Shopify é independente.
- A conexão OAuth opcional da Shopify usa SHOPIFY_CLIENT_ID e SHOPIFY_CLIENT_SECRET. Reconecte para consentir em read_orders e verifique a assinatura ORDERS_PAID. Atribuição por nova_id na landing_site. O total de pedidos pagos não deduz estornos. Preserve a query string no redirecionamento da loja.
- FlowNexa e NovaMail usam uma chave por proprietário e origem. Em Conexões gere e guarde a chave no servidor de origem. A emissão de nova chave invalida a anterior. Ao fechar a venda, envie POST JSON a https://novvideos.online/api/webhooks/ads com os campos source (flownexa ou novamail), event (ID estável do pedido de até 100 caracteres alfanuméricos, hífen ou sublinhado), nova_id (UUID da query do anúncio), amount (número positivo em unidades da moeda) e currency (ISO em maiúsculas). Envie x-nova-time em segundos Unix e x-nova-signature com o HMAC-SHA256 hexadecimal de timestamp + ponto + corpo exato, usando a chave do canal. A janela é de cinco minutos. Envie somente dados da venda, sem dados pessoais. Os totais ficam separados por canal e moeda para evitar misturar vendas e atribuição da Meta.

## Operação

O cron autenticado por CRON_SECRET roda no minuto 42 de cada hora e atende até 12 contas por execução em rodízio. O relatório da Meta considera sete dias e até 2.500 anúncios por conta. A rotina usa a mesma moeda da conta, sem conversões. Somente campanhas criadas pela NOVA e configuradas para automação podem receber alterações. Para interromper a gestão, use Voltar ao manual. Para parar a veiculação, use Pausar na Meta e confirme no Gerenciador.

No modo assistido, a ação exige nova avaliação e aprovação da mesma recomendação. No automático, após o gasto mínimo, ROAS abaixo da metade da meta sugere pausa. Abaixo da meta reduz em até 10% até o orçamento inicial. Três compras e ROAS de pelo menos 120% da meta permitem alta de até 10%. Existe intervalo mínimo de 24 horas entre ajustes de orçamento. A referência mensal é por campanha. Se o gasto reportado somado a um dia exceder essa referência, a ação é pausar. Atrasos de métricas e indisponibilidade das APIs podem causar gastos superiores. Configure também os limites no gerenciador da plataforma. A distribuição entre variações do mesmo conjunto cabe à Meta.

## Cenas com HappyWan

A partir de 30/12/2026 a seleção da API de vídeo é explícita. A NOVA valida a configuração antes de reservar créditos. Sem configuração, o editor informa indisponibilidade. Não há troca automática de provedor.

- Para o teste pessoal do assinante, configure NOVA_VIDEO_PROVIDER=qwen-plan, NOVA_QWEN_SUBSCRIBER_ID com o ID Clerk da conta administrativa do assinante e NOVA_QWEN_VIDEO_KEY com uma chave dedicada do Token Plan. O servidor exige a coincidência de titular e a função admin.
- Para uso comercial com cobrança separada e autorização do responsável, NOVA_VIDEO_PROVIDER=qwen-cloud usa NOVA_QWEN_VIDEO_KEY do workspace de Singapura. A alternativa fal requer NOVA_VIDEO_PROVIDER=fal e FAL_KEY. Não habilitar cobrança por uso sem autorização do André.
- Não inserir sessões, cookies ou senhas do Qwen Chat. Os créditos de vídeo do chat não foram validados como saldo de API. Credenciais ficam nas variáveis privadas do NexaCloud.
- Testar pelo editor autenticado da NOVA. Conferir ação física, continuidade da embalagem ou roupa e MP4 em rascunhos. Não substituir o vídeo por uma animação de fotos.
