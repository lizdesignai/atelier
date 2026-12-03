# Fase 0 — Fundação da Agenda e identidade

Esta entrega prepara o banco e os contratos do Atelier. Ela não ativa o Clerk,
não muda sessões, não cria páginas públicas e não altera o login atual.

## Limites da fase

- O PostgreSQL segue sendo a fonte de verdade para `profiles`, papéis, projetos e produtos.
- O Clerk será vinculado pelo identificador estável `profiles.clerk_user_id`.
- E-mail serve para descoberta e verificação inicial, nunca como chave definitiva de autorização.
- Reservas novas serão gravadas em `bookings`; `prospect_meetings` continuará sendo legado operacional até a fase de projeção.

## Segurança de vinculação

Uma conta nova com e-mail diferente não pode assumir automaticamente um perfil antigo.
A Fase 1 exigirá: confirmação pelo e-mail antigo, ou transferência aprovada por
admin/gestor. Cada ação deve gerar uma linha em `identity_links` e um evento de auditoria.

## Estados de reserva

- `pending`: horário separado, aguardando confirmação operacional quando aplicável.
- `confirmed`: reserva ativa e protegida contra sobreposição do responsável.
- `cancelled`, `completed`, `no_show`: estados finais.

## Fase 1 — Clerk para clientes

A Fase 1 foi preparada sem ativação automática:

- `@clerk/nextjs` envolve a aplicação e processa sessões em `src/proxy.ts`.
- `/sign-in`, `/sign-up` e `/auth/callback` realizam o fluxo hospedado do Clerk.
- O callback resolve o usuário Clerk para `profiles`, criando um cliente prospect
  apenas se não houver perfil interno com aquele e-mail.
- Para um cliente legado, a ligação automática só ocorre quando o e-mail primário
  do Clerk está verificado e existe exatamente um perfil cliente sem vínculo Clerk.
- A ponte cria o cookie JWT atual depois de validar o Clerk; isso preserva páginas
  e APIs legadas enquanto a autorização é migrada gradualmente.
- `POST /api/webhooks/clerk` valida assinatura Svix e registra recibos idempotentes
  em `clerk_webhook_receipts`.

### Ativação controlada

1. No Clerk Dashboard, criar o webhook para `https://SEU_DOMINIO/api/webhooks/clerk`
   e configurar `CLERK_WEBHOOK_SIGNING_SECRET` somente no ambiente do servidor.
2. Confirmar que os URLs de redirecionamento do Clerk incluem
   `/sign-in`, `/sign-up` e `/auth/callback` no domínio de produção.
3. Habilitar `CLERK_CLIENT_AUTH=true` somente em staging, validar um cliente já
   cadastrado e um novo prospect, e então liberar em produção.
4. Não habilitar `BOOKING_V1` nesta fase; a Agenda externa pertence à Fase 2.

Para uma troca de e-mail, não há transferência automática. O fluxo de reivindicação
verificada e a tela administrativa de transferência serão entregues antes de expor
essa possibilidade ao cliente.

## Fase 2 — Agenda externa

- O cliente autenticado pode consultar serviços elegíveis, disponibilidade e suas
  próprias reservas em `/agenda`.
- A elegibilidade é resolvida no servidor: clientes sem produto ativo recebem a
  conversa de descoberta; clientes com produto ativo recebem também os serviços
  contratados. O Mapa permanece uma porta de entrada, não uma contratação implícita.
- Horários são calculados e revalidados no servidor, em `America/Sao_Paulo`; a
  restrição de sobreposição do banco protege o responsável contra corrida de requisições.
- Gestão configura faixas de disponibilidade em
  `/admin/agenda/disponibilidade`.
- A exposição é controlada por `BOOKING_V1=true` (ou a variante pública quando for
  necessário renderizar elementos do cliente).

## Fase 3 — Operação interna

- `bookings` continua sendo a fonte de verdade. Ao criar a reserva, ela é projetada
  para uma `task` e para um `prospect_meeting`, ligados pelos IDs gravados na própria
  reserva. A tarefa alimenta o fluxo Tessera já sincronizado pela base legada.
- A gestão triage as solicitações em `/admin/agenda/reservas`: confirmar ou recusar
  atualiza a reserva, seus espelhos e notifica o cliente.
- Cancelamentos feitos pelo cliente respeitam a janela de 24 horas e também
  cancelam os espelhos internos, com aviso à gestão.
- A criação da reserva não é desfeita se uma notificação falhar: o horário continua
  protegido, evitando duplicidade por uma nova tentativa do cliente. Falhas de
  projeção são registradas no servidor para reparo operacional.

### Entrada em produção

1. Aplicar a migração `010_booking_operational_projection.sql` em cada ambiente.
2. Configurar disponibilidade e abrir `/admin/agenda/reservas` para a equipe.
3. Validar uma reserva completa em staging: criação, projeções, confirmação,
   notificação e cancelamento.
4. Só então habilitar `BOOKING_V1=true` em produção.

## Integração Google Calendar e Outlook

Cada membro da equipe conecta apenas o próprio calendário em
`/admin/integracoes/calendario`. A aplicação consulta conflitos do responsável
antes de oferecer um horário e cria um evento externo quando a gestão confirma a
reserva. Tokens OAuth são cifrados com AES-256-GCM antes de serem gravados.

### Variáveis de ambiente

```
NEXT_PUBLIC_SITE_URL=https://atelier.studioveronna.com.br
CALENDAR_TOKEN_ENCRYPTION_KEY=<32 bytes aleatórios codificados em Base64>
GOOGLE_CALENDAR_CLIENT_ID=...
GOOGLE_CALENDAR_CLIENT_SECRET=...
MICROSOFT_CALENDAR_CLIENT_ID=...
MICROSOFT_CALENDAR_CLIENT_SECRET=...
```

Cadastre estes retornos exatos nos provedores:

- Google: `https://atelier.studioveronna.com.br/api/calendar/oauth/google/callback`
- Microsoft: `https://atelier.studioveronna.com.br/api/calendar/oauth/microsoft/callback`

No Google, habilite a Calendar API e solicite somente os escopos de eventos e
free/busy usados pela aplicação. No Microsoft Entra, crie um App Registration
web com permissão delegada `Calendars.ReadWrite` e `offline_access`.
