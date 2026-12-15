-- 021_sintonia_indexes_and_reads.sql
-- Corrige erro 42P10 no ON CONFLICT (channel_id, user_id) de channel_reads,
-- garante unicidade em message_reactions e acelera consultas do Sintonia.

DELETE FROM public.channel_reads
WHERE channel_id IS NULL OR user_id IS NULL;

DELETE FROM public.channel_reads a
USING public.channel_reads b
WHERE a.channel_id = b.channel_id
  AND a.user_id = b.user_id
  AND (
    a.last_read_at < b.last_read_at
    OR (a.last_read_at = b.last_read_at AND a.id < b.id)
  );

DELETE FROM public.message_reactions a
USING public.message_reactions b
WHERE a.message_id = b.message_id
  AND a.user_id = b.user_id
  AND a.emoji = b.emoji
  AND (
    a.created_at < b.created_at
    OR (a.created_at = b.created_at AND a.id < b.id)
  );

CREATE UNIQUE INDEX IF NOT EXISTS uq_channel_reads_channel_user
  ON public.channel_reads (channel_id, user_id);

CREATE UNIQUE INDEX IF NOT EXISTS uq_message_reactions_msg_user_emoji
  ON public.message_reactions (message_id, user_id, emoji);

CREATE INDEX IF NOT EXISTS idx_messages_channel_created
  ON public.messages (channel_id, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_channels_type_archived
  ON public.channels (type, is_archived, created_at DESC);
