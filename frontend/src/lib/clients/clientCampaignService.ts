import { getDb } from '@/lib/db';
import { sendStudioEmail } from '@/lib/serverNotifications';
import { isValidRealEmail } from '@/lib/resend';
import {
  AUTO_TAG_SLUGS,
  getAutoTagMeta,
  invalidateAutoTagsCooldown,
  syncAutoClientTags,
} from './clientAutoTags';
import { ensureCrmSchema } from './crmSchema';
import {
  resolveSmartSegmentRecipients,
  type AudienceRecipient,
  type SmartSegmentKey,
} from './clientSmartSegments';
import type { CrmEmailCampaign, CrmTag } from './types';

function slugifyTag(name: string): string {
  return (
    name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'tag'
  );
}

export async function listTags(): Promise<CrmTag[]> {
  const sql = getDb();
  await ensureCrmSchema(sql);
  const rows = await sql`
    SELECT
      t.id, t.name, t.slug, t.color, t.description,
      COUNT(ct.client_id)::int AS client_count
    FROM public.crm_tags t
    LEFT JOIN public.crm_client_tags ct ON ct.tag_id = t.id
    GROUP BY t.id
    ORDER BY t.name ASC
  `;
  return (rows as any[]).map((r) => {
    const slug = String(r.slug);
    return {
      id: String(r.id),
      name: String(r.name),
      slug,
      color: String(r.color || '#142C48'),
      description: r.description ? String(r.description) : null,
      clientCount: Number(r.client_count || 0),
      ...getAutoTagMeta(slug),
    };
  });
}

export async function createTag(input: {
  name: string;
  color?: string;
  description?: string | null;
}): Promise<CrmTag> {
  const sql = getDb();
  await ensureCrmSchema(sql);
  const cleanName = input.name.trim().slice(0, 80);
  if (cleanName.length < 2) throw new Error('Nome da tag deve ter ao menos 2 caracteres.');
  const slug = slugifyTag(cleanName);
  const color = /^#[0-9A-Fa-f]{6}$/.test(input.color || '') ? input.color! : '#142C48';

  const [row] = await sql`
    INSERT INTO public.crm_tags (name, slug, color, description)
    VALUES (${cleanName}, ${slug}, ${color}, ${input.description || null})
    ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, color = EXCLUDED.color
    RETURNING id, name, slug, color, description
  `;
  invalidateAutoTagsCooldown();
  return {
    id: String(row.id),
    name: String(row.name),
    slug: String(row.slug),
    color: String(row.color),
    description: row.description ? String(row.description) : null,
    clientCount: 0,
    ...getAutoTagMeta(String(row.slug)),
  };
}

export async function deleteTag(tagId: string): Promise<void> {
  const sql = getDb();
  await ensureCrmSchema(sql);
  await sql`DELETE FROM public.crm_tags WHERE id = ${tagId}::uuid`;
  invalidateAutoTagsCooldown();
}

export async function setTagClients(tagId: string, clientIds: string[]): Promise<void> {
  const sql = getDb();
  await ensureCrmSchema(sql);

  const [tagRow] = await sql`SELECT slug FROM public.crm_tags WHERE id = ${tagId}::uuid LIMIT 1`;
  const isAutoManaged = tagRow ? AUTO_TAG_SLUGS.has(String(tagRow.slug)) : false;

  const currentRows = await sql`SELECT client_id FROM public.crm_client_tags WHERE tag_id = ${tagId}::uuid`;
  const prevSet = new Set((currentRows as any[]).map((r) => String(r.client_id)));
  const nextSet = new Set(clientIds.filter(Boolean));

  const added = Array.from(nextSet).filter((cid) => !prevSet.has(cid));
  const removed = Array.from(prevSet).filter((cid) => !nextSet.has(cid));

  for (const cid of added) {
    await sql`
      INSERT INTO public.crm_client_tags (client_id, tag_id, source)
      VALUES (${cid}::uuid, ${tagId}::uuid, 'manual')
      ON CONFLICT (client_id, tag_id) DO UPDATE SET source = 'manual'
    `;
    await sql`
      DELETE FROM public.crm_client_tag_suppressions
      WHERE client_id = ${cid}::uuid AND tag_id = ${tagId}::uuid
    `;
  }

  for (const cid of removed) {
    await sql`
      DELETE FROM public.crm_client_tags
      WHERE client_id = ${cid}::uuid AND tag_id = ${tagId}::uuid
    `;
    if (isAutoManaged) {
      await sql`
        INSERT INTO public.crm_client_tag_suppressions (client_id, tag_id)
        VALUES (${cid}::uuid, ${tagId}::uuid)
        ON CONFLICT (client_id, tag_id) DO NOTHING
      `;
    }
  }
}

export async function syncAutoLeadTag(): Promise<void> {
  await syncAutoClientTags({ force: true });
}

export async function setClientTags(clientId: string, tagIds: string[]): Promise<CrmTag[]> {
  const sql = getDb();
  await ensureCrmSchema(sql);

  const [currentRows, allTagRows] = await Promise.all([
    sql`SELECT tag_id FROM public.crm_client_tags WHERE client_id = ${clientId}::uuid`,
    sql`SELECT id, slug FROM public.crm_tags`,
  ]);
  const slugByTagId = new Map((allTagRows as any[]).map((t) => [String(t.id), String(t.slug)]));
  const prevSet = new Set((currentRows as any[]).map((r) => String(r.tag_id)));
  const nextSet = new Set(tagIds.filter(Boolean));

  const added = Array.from(nextSet).filter((tid) => !prevSet.has(tid));
  const removed = Array.from(prevSet).filter((tid) => !nextSet.has(tid));

  for (const tid of added) {
    await sql`
      INSERT INTO public.crm_client_tags (client_id, tag_id, source)
      VALUES (${clientId}::uuid, ${tid}::uuid, 'manual')
      ON CONFLICT (client_id, tag_id) DO UPDATE SET source = 'manual'
    `;
    await sql`
      DELETE FROM public.crm_client_tag_suppressions
      WHERE client_id = ${clientId}::uuid AND tag_id = ${tid}::uuid
    `;
  }

  for (const tid of removed) {
    await sql`
      DELETE FROM public.crm_client_tags
      WHERE client_id = ${clientId}::uuid AND tag_id = ${tid}::uuid
    `;
    const slug = slugByTagId.get(tid);
    if (slug && AUTO_TAG_SLUGS.has(slug)) {
      await sql`
        INSERT INTO public.crm_client_tag_suppressions (client_id, tag_id)
        VALUES (${clientId}::uuid, ${tid}::uuid)
        ON CONFLICT (client_id, tag_id) DO NOTHING
      `;
    }
  }

  const rows = await sql`
    SELECT t.id, t.name, t.slug, t.color, t.description, COALESCE(ct.source, 'manual') AS source
    FROM public.crm_tags t
    JOIN public.crm_client_tags ct ON ct.tag_id = t.id
    WHERE ct.client_id = ${clientId}::uuid
    ORDER BY t.name ASC
  `;
  return (rows as any[]).map((r) => {
    const slug = String(r.slug);
    return {
      id: String(r.id),
      name: String(r.name),
      slug,
      color: String(r.color),
      description: r.description ? String(r.description) : null,
      assignmentSource: r.source === 'auto' ? 'auto' : 'manual',
      ...getAutoTagMeta(slug),
    };
  });
}

export function renderCampaignBody(
  template: string,
  vars: { nome: string; empresa?: string | null },
): string {
  const firstName = vars.nome.trim().split(/\s+/)[0] || vars.nome;
  const escaped = template
    .replace(/\{\{nome\}\}/gi, firstName)
    .replace(/\{\{nome_completo\}\}/gi, vars.nome)
    .replace(/\{\{empresa\}\}/gi, vars.empresa || 'sua marca')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  return escaped
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px 0;line-height:1.65;">${p.replace(/\n/g, '<br/>')}</p>`)
    .join('');
}

export interface AudienceFilterOptions {
  audienceType?: 'clients' | 'leads' | 'all';
  tagIds?: string[];
  tagMatchMode?: 'any' | 'all';
  serviceFilter?: string | null;
  smartSegmentKey?: string | null;
}

export async function resolveCampaignAudience(
  optionsOrTags: string[] | AudienceFilterOptions,
  legacyServiceFilter?: string | null,
): Promise<AudienceRecipient[]> {
  const opts: AudienceFilterOptions = Array.isArray(optionsOrTags)
    ? { audienceType: 'clients', tagIds: optionsOrTags, serviceFilter: legacyServiceFilter }
    : optionsOrTags;

  if (opts.smartSegmentKey) {
    return resolveSmartSegmentRecipients(opts.smartSegmentKey as SmartSegmentKey);
  }

  const sql = getDb();
  await ensureCrmSchema(sql);

  const audienceType = opts.audienceType || 'clients';
  const cleanTags = Array.from(new Set((opts.tagIds || []).filter(Boolean)));
  const cleanService = opts.serviceFilter?.trim() || null;
  const tagMatchMode = opts.tagMatchMode || 'any';

  const recipients: AudienceRecipient[] = [];
  const seenEmails = new Set<string>();

  if (audienceType === 'clients' || audienceType === 'all') {
    const [clientRows, clientTagRows, projRows] = await Promise.all([
      sql`
        SELECT id, COALESCE(nome, 'Cliente') AS nome, email, empresa
        FROM public.profiles
        WHERE role = 'client' AND email IS NOT NULL
        ORDER BY nome ASC
      `,
      sql`
        SELECT ct.client_id, t.id AS tag_id, t.name AS tag_name
        FROM public.crm_client_tags ct
        JOIN public.crm_tags t ON t.id = ct.tag_id
      `,
      sql`
        SELECT client_id, service_type, type, status
        FROM public.projects
        WHERE status IN ('active', 'delivered', 'completed')
      `,
    ]);

    const tagsByClient = new Map<string, Array<{ id: string; name: string }>>();
    for (const r of clientTagRows as any[]) {
      const cid = String(r.client_id);
      const list = tagsByClient.get(cid) || [];
      list.push({ id: String(r.tag_id), name: String(r.tag_name) });
      tagsByClient.set(cid, list);
    }

    const servicesByClient = new Map<string, string[]>();
    for (const p of projRows as any[]) {
      if (!p.client_id) continue;
      const cid = String(p.client_id);
      const list = servicesByClient.get(cid) || [];
      list.push(`${p.service_type || ''} ${p.type || ''}`.toLowerCase());
      servicesByClient.set(cid, list);
    }

    for (const c of clientRows as any[]) {
      if (!isValidRealEmail(c.email)) continue;
      const cid = String(c.id);
      const cTags = tagsByClient.get(cid) || [];
      const cTagIds = new Set(cTags.map((t) => t.id));

      if (cleanTags.length > 0) {
        const matchesTags = tagMatchMode === 'all'
          ? cleanTags.every((id) => cTagIds.has(id))
          : cleanTags.some((id) => cTagIds.has(id));
        if (!matchesTags) continue;
      }

      if (cleanService) {
        const cServices = servicesByClient.get(cid) || [];
        if (cleanService === '__none__') {
          if (cServices.length > 0) continue;
        } else if (!cServices.some((s) => s.includes(cleanService.toLowerCase()))) {
          continue;
        }
      }

      const em = String(c.email).toLowerCase().trim();
      if (seenEmails.has(em)) continue;
      seenEmails.add(em);
      recipients.push({
        id: cid,
        nome: String(c.nome),
        email: String(c.email),
        empresa: c.empresa ? String(c.empresa) : null,
        source: 'client',
        tags: cTags.map((t) => t.name),
      });
    }
  }

  if ((audienceType === 'leads' || audienceType === 'all') && cleanTags.length === 0 && !cleanService) {
    const [leadProfiles, nativeLeads] = await Promise.all([
      sql`SELECT id, nome, email, empresa FROM public.profiles WHERE role = 'lead' AND email IS NOT NULL`,
      sql`SELECT id, nome, email, nicho FROM public.leads WHERE status = 'prospect' AND email IS NOT NULL`.catch(() => []),
    ]);
    for (const l of [...(leadProfiles as any[]), ...(nativeLeads as any[])]) {
      if (!isValidRealEmail(l.email)) continue;
      const em = String(l.email).toLowerCase().trim();
      if (seenEmails.has(em)) continue;
      seenEmails.add(em);
      recipients.push({
        id: String(l.id),
        nome: String(l.nome || 'Contato'),
        email: String(l.email),
        empresa: l.empresa ? String(l.empresa) : l.nicho ? String(l.nicho) : null,
        source: 'lead',
        tags: [],
      });
    }
  }

  return recipients;
}

export async function listCampaigns(): Promise<CrmEmailCampaign[]> {
  const sql = getDb();
  await ensureCrmSchema(sql);
  const rows = await sql`
    SELECT * FROM public.crm_email_campaigns
    ORDER BY created_at DESC
    LIMIT 60
  `;
  return (rows as any[]).map((r) => ({
    id: String(r.id),
    name: String(r.name),
    subject: String(r.subject),
    bodyMarkdown: String(r.body_markdown),
    targetAudienceType: (r.target_audience_type || 'clients') as 'clients' | 'leads' | 'all',
    targetTagIds: Array.isArray(r.target_tag_ids) ? r.target_tag_ids.map(String) : [],
    targetServiceFilter: r.target_service_filter ? String(r.target_service_filter) : null,
    smartSegmentKey: r.smart_segment_key ? String(r.smart_segment_key) : null,
    status: r.status,
    sentCount: Number(r.sent_count || 0),
    failedCount: Number(r.failed_count || 0),
    sentAt: r.sent_at ? new Date(r.sent_at).toISOString() : null,
    createdAt: new Date(r.created_at).toISOString(),
  }));
}

export async function createCampaign(
  input: {
    name: string;
    subject: string;
    bodyMarkdown: string;
    targetAudienceType?: 'clients' | 'leads' | 'all';
    targetTagIds: string[];
    targetServiceFilter?: string | null;
    smartSegmentKey?: string | null;
  },
  actorId: string,
): Promise<CrmEmailCampaign> {
  const sql = getDb();
  await ensureCrmSchema(sql);
  const audienceType = input.targetAudienceType || 'clients';
  const [r] = await sql`
    INSERT INTO public.crm_email_campaigns (
      name, subject, body_markdown, target_audience_type, target_tag_ids,
      target_service_filter, smart_segment_key, status, created_by
    ) VALUES (
      ${input.name.trim()}, ${input.subject.trim()}, ${input.bodyMarkdown},
      ${audienceType}, ${input.targetTagIds}::uuid[],
      ${input.targetServiceFilter || null}, ${input.smartSegmentKey || null}, 'draft', ${actorId}::uuid
    )
    RETURNING *
  `;
  return {
    id: String(r.id),
    name: String(r.name),
    subject: String(r.subject),
    bodyMarkdown: String(r.body_markdown),
    targetAudienceType: (r.target_audience_type || 'clients') as 'clients' | 'leads' | 'all',
    targetTagIds: Array.isArray(r.target_tag_ids) ? r.target_tag_ids.map(String) : [],
    targetServiceFilter: r.target_service_filter ? String(r.target_service_filter) : null,
    smartSegmentKey: r.smart_segment_key ? String(r.smart_segment_key) : null,
    status: r.status,
    sentCount: 0,
    failedCount: 0,
    sentAt: null,
    createdAt: new Date(r.created_at).toISOString(),
  };
}

export async function dispatchCampaign(
  campaignId: string,
  options: { mode: 'test'; testEmail: string } | { mode: 'batch' },
): Promise<{ sentCount: number; failedCount: number; errors: string[] }> {
  const sql = getDb();
  await ensureCrmSchema(sql);
  const [camp] = await sql`
    SELECT * FROM public.crm_email_campaigns WHERE id = ${campaignId}::uuid LIMIT 1
  `;
  if (!camp) throw new Error('Campanha não encontrada.');

  if (options.mode === 'test') {
    if (!isValidRealEmail(options.testEmail)) throw new Error('E-mail de teste inválido.');
    const htmlBody = renderCampaignBody(String(camp.body_markdown), {
      nome: 'Equipe Studio Veronna',
      empresa: 'Studio Veronna',
    });
    const res = await sendStudioEmail({
      to: options.testEmail,
      type: 'custom',
      templateData: {
        subject: `[TESTE] ${camp.subject}`,
        body: htmlBody,
        badgeText: 'Prévia de Campanha',
        buttonText: 'Acessar o Atelier',
        link: '/cockpit',
      },
    });
    if (!res.success) {
      throw new Error(res.error || 'Falha ao enviar e-mail de teste.');
    }
    return { sentCount: 1, failedCount: 0, errors: [] };
  }

  const tagIds = Array.isArray(camp.target_tag_ids) ? camp.target_tag_ids.map(String) : [];
  const audience = await resolveCampaignAudience({
    audienceType: (camp.target_audience_type || 'clients') as 'clients' | 'leads' | 'all',
    tagIds,
    serviceFilter: camp.target_service_filter,
    smartSegmentKey: camp.smart_segment_key,
  });
  if (audience.length === 0) {
    throw new Error('Nenhum contato com e-mail válido encontrado para os filtros selecionados.');
  }

  await sql`UPDATE public.crm_email_campaigns SET status = 'sending', updated_at = NOW() WHERE id = ${campaignId}::uuid`;

  let sentCount = 0;
  let failedCount = 0;
  const errors: string[] = [];

  for (const recipient of audience) {
    const htmlBody = renderCampaignBody(String(camp.body_markdown), {
      nome: recipient.nome,
      empresa: recipient.empresa,
    });
    const res = await sendStudioEmail({
      to: recipient.email,
      type: 'custom',
      templateData: {
        subject: String(camp.subject),
        clientName: recipient.nome,
        body: htmlBody,
        badgeText: 'Comunicado Atelier',
        buttonText: 'Abrir meu Cockpit',
        link: '/cockpit',
      },
    });

    const profileFk = recipient.source === 'client' ? recipient.id : null;
    if (res.success && res.sentTo.length > 0) {
      sentCount += 1;
      await sql`
        INSERT INTO public.crm_email_sends (campaign_id, client_id, recipient_email, recipient_name, status, provider_message_id)
        VALUES (${campaignId}::uuid, ${profileFk}, ${recipient.email}, ${recipient.nome}, 'sent', ${(res as any).data?.id || null})
      `;
    } else {
      failedCount += 1;
      const errMsg = res.error || 'Falha desconhecida no provedor';
      errors.push(`${recipient.email}: ${errMsg}`);
      await sql`
        INSERT INTO public.crm_email_sends (campaign_id, client_id, recipient_email, recipient_name, status, error_message)
        VALUES (${campaignId}::uuid, ${profileFk}, ${recipient.email}, ${recipient.nome}, 'failed', ${errMsg})
      `;
    }
  }

  const finalStatus = sentCount > 0 ? 'sent' : 'failed';
  await sql`
    UPDATE public.crm_email_campaigns
       SET status = ${finalStatus},
           sent_count = ${sentCount},
           failed_count = ${failedCount},
           sent_at = NOW(),
           updated_at = NOW()
     WHERE id = ${campaignId}::uuid
  `;

  return { sentCount, failedCount, errors };
}
