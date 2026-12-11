import type { DrawerDetailResponse, OverviewFormState } from './drawerTypes';

export function buildWorkItemPatch(data: DrawerDetailResponse, form: OverviewFormState): Record<string, any> {
  const patch: Record<string, any> = {
    version: data.item.version,
    description: form.description.trim() || null,
    remaining_estimate_minutes: form.remainingMinutes === '' ? null : Number(form.remainingMinutes),
    metadata: {
      ...(data.item.metadata || {}),
      deliverables: form.deliverables,
      caption: form.caption.trim() || null,
    },
  };
  if (data.permissions.canEditAll) {
    patch.title = form.title.trim();
    patch.type = form.type;
    patch.priority = form.priority;
    patch.owner_id = form.ownerId || null;
    patch.reviewer_id = form.reviewerId || null;
    patch.due_at = form.dueAt ? new Date(`${form.dueAt}T18:00:00.000Z`).toISOString() : null;
    patch.internal_due_at = form.internalDueAt ? new Date(`${form.internalDueAt}T18:00:00.000Z`).toISOString() : null;
    patch.estimate_minutes = Number(form.estimateMinutes);
    patch.acceptance_criteria = form.acceptanceCriteria.trim() || null;
    patch.client_visible = form.clientVisible;
  }
  return patch;
}

export async function uploadDeliverableFiles(
  itemId: string,
  files: File[],
): Promise<Array<{ label: string; url: string }>> {
  const uploadedEntries: Array<{ label: string; url: string }> = [];
  for (const file of files.slice(0, 6)) {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const fd = new FormData();
    fd.append('bucket', 'deliverables');
    fd.append('path', `${itemId}/${Date.now()}-${safeName}`);
    fd.append('file', file);
    fd.append('contentType', file.type || 'application/octet-stream');
    const upRes = await fetch('/api/storage/upload', { method: 'POST', body: fd });
    const upJson = await upRes.json();
    if (!upRes.ok || !upJson?.data?.publicUrl) {
      throw new Error(upJson?.error?.message || `Falha ao enviar ${file.name}`);
    }
    uploadedEntries.push({ label: file.name, url: upJson.data.publicUrl });
  }
  return uploadedEntries;
}
