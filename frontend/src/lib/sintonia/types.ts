export interface SintoniaProfile {
  id: string;
  nome: string;
  avatar_url: string | null;
  role: string;
  email?: string | null;
  current_mood?: string | null;
  current_song_id?: string | null;
  is_self?: boolean;
}

export interface SintoniaChannel {
  id: string;
  name: string;
  type: string;
  description?: string | null;
  project_id?: string | null;
  client_name?: string | null;
  client_avatar?: string | null;
  project_status?: string | null;
  partner_id?: string;
  partner_profile?: SintoniaProfile;
  is_self?: boolean;
  is_private?: boolean;
  created_at?: string;
  unread_count: number;
  last_message_at: string | null;
  last_message_preview: string | null;
}

export interface SintoniaMessage {
  id: string;
  channel_id: string;
  sender_id: string;
  text_content: string | null;
  attachment_url: string | null;
  parent_id: string | null;
  created_at: string;
  profiles?: SintoniaProfile | null;
}

export interface SintoniaReaction {
  emoji: string;
  count: number;
  users: string[];
  reacted: boolean;
}

export type SintoniaReactionsMap = Record<string, Record<string, SintoniaReaction>>;

export interface SintoniaWorkspacePayload {
  success: true;
  currentUser: SintoniaProfile;
  corporateChannels: SintoniaChannel[];
  clientChannels: SintoniaChannel[];
  dmChannels: SintoniaChannel[];
  defaultChannelId: string;
  teamMembers: SintoniaProfile[];
  unreadCounts: Record<string, number>;
  totalUnread: number;
}

export const EMOJI_QUICK = ['🔥', '❤️', '👏', '🚀', '😂', '✅', '💡', '👀'] as const;

export const MOOD_OPTIONS = [
  { id: 'focado', icon: '🚀', label: 'Focado' },
  { id: 'criativo', icon: '💡', label: 'Criativo' },
  { id: 'cansado', icon: '☕', label: 'No Café' },
  { id: 'animado', icon: '🎉', label: 'Animado' },
  { id: 'zen', icon: '🧘', label: 'Zen' },
  { id: 'caotico', icon: '🌪️', label: 'Correria' },
] as const;

export function isImageAttachmentUrl(url: string): boolean {
  return /\.(jpg|jpeg|png|gif|webp|svg)(\?|$)/i.test(url);
}
