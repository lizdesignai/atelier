// src/components/sintonia/useSintoniaState.ts
'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  SintoniaChannel,
  SintoniaMessage,
  SintoniaProfile,
  SintoniaReactionsMap,
} from '@/lib/sintonia/types';

export function useSintoniaState() {
  const [isLoading, setIsLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<SintoniaProfile | null>(null);
  const [teamMembers, setTeamMembers] = useState<SintoniaProfile[]>([]);

  const [corporateChannels, setCorporateChannels] = useState<SintoniaChannel[]>([]);
  const [dmChannels, setDmChannels] = useState<SintoniaChannel[]>([]);
  const [clientChannels, setClientChannels] = useState<SintoniaChannel[]>([]);
  const [activeChannelId, setActiveChannelId] = useState<string | null>(null);
  const [unreadCounts, setUnreadCounts] = useState<Record<string, number>>({});

  const [messages, setMessages] = useState<SintoniaMessage[]>([]);
  const [reactions, setReactions] = useState<SintoniaReactionsMap>({});
  const [isFetchingMessages, setIsFetchingMessages] = useState(false);

  const [composerText, setComposerText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [replyingTo, setReplyingTo] = useState<SintoniaMessage | null>(null);
  const [pendingAttachment, setPendingAttachment] = useState<{ url: string; name: string } | null>(null);

  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [isSendingThread, setIsSendingThread] = useState(false);

  const channelsInFlightRef = useRef(false);
  const activeChannelRef = useRef<string | null>(null);
  const bcRef = useRef<BroadcastChannel | null>(null);
  activeChannelRef.current = activeChannelId;

  const notifySync = useCallback(() => {
    try {
      bcRef.current?.postMessage({ type: 'sintonia-updated' });
    } catch {}
  }, []);

  const loadChannels = useCallback(async (selectDefault = false) => {
    if (channelsInFlightRef.current) return;
    channelsInFlightRef.current = true;
    try {
      const res = await fetch('/api/sintonia?action=channels', { credentials: 'include' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Não foi possível carregar os canais do Sintonia.');
      }
      setErrorBanner(null);
      if (data.currentUser) setCurrentUser(data.currentUser);
      if (data.teamMembers) setTeamMembers(data.teamMembers);
      setCorporateChannels(data.corporateChannels || []);
      setDmChannels(data.dmChannels || []);
      setClientChannels(data.clientChannels || []);
      setUnreadCounts(data.unreadCounts || {});

      if (selectDefault && !activeChannelRef.current) {
        const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
        const urlChannel = params?.get('channel');
        const all: SintoniaChannel[] = [
          ...(data.corporateChannels || []),
          ...(data.dmChannels || []),
          ...(data.clientChannels || []),
        ];
        if (urlChannel && all.some((c) => c.id === urlChannel)) {
          setActiveChannelId(urlChannel);
        } else if (data.defaultChannelId) {
          setActiveChannelId(data.defaultChannelId);
        } else if (all[0]) {
          setActiveChannelId(all[0].id);
        }
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Erro ao sincronizar canais.');
    } finally {
      channelsInFlightRef.current = false;
      setIsLoading(false);
    }
  }, []);

  const loadMessages = useCallback(async (channelId: string, background = false) => {
    if (!channelId) return;
    if (!background) setIsFetchingMessages(true);
    try {
      const res = await fetch(`/api/sintonia?action=messages&channelId=${encodeURIComponent(channelId)}`, {
        credentials: 'include',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        if (!background) setErrorBanner(data.error || 'Não foi possível carregar as mensagens.');
        return;
      }
      if (activeChannelRef.current !== channelId) return;
      setErrorBanner(null);
      setMessages(data.messages || []);
      setReactions(data.reactions || {});
      setUnreadCounts((prev) => ({ ...prev, [channelId]: 0 }));
      notifySync();
    } catch {
      if (!background) setErrorBanner('Falha de rede ao buscar mensagens.');
    } finally {
      if (!background) setIsFetchingMessages(false);
    }
  }, [notifySync]);

  useEffect(() => {
    void loadChannels(true);
  }, [loadChannels]);

  useEffect(() => {
    if (!activeChannelId) return;
    setReplyingTo(null);
    setActiveThreadId(null);
    void loadMessages(activeChannelId, false);
  }, [activeChannelId, loadMessages]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if ('BroadcastChannel' in window) {
      bcRef.current = new BroadcastChannel('atelier-sintonia-sync');
    }
    const tick = () => {
      if (document.visibilityState !== 'visible') return;
      if (activeChannelRef.current) void loadMessages(activeChannelRef.current, true);
      void loadChannels(false);
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') tick();
    };
    document.addEventListener('visibilitychange', onVisible);
    const id = setInterval(tick, 6000);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
      bcRef.current?.close();
    };
  }, [loadChannels, loadMessages]);

  const sendMessage = async (opts?: { text?: string; parentId?: string | null; attachmentUrl?: string | null }) => {
    const channelId = activeChannelId;
    if (!channelId || !currentUser) return false;
    const isThread = Boolean(opts?.parentId);
    const text = (opts?.text !== undefined ? opts.text : composerText).trim();
    const attachmentUrl = opts?.attachmentUrl !== undefined ? opts.attachmentUrl : pendingAttachment?.url || null;
    const parentId = opts?.parentId !== undefined ? opts.parentId : replyingTo?.id || null;
    if (!text && !attachmentUrl) return false;

    if (isThread) setIsSendingThread(true);
    else {
      setIsSending(true);
      setComposerText('');
      setPendingAttachment(null);
      setReplyingTo(null);
    }

    const tempId = `temp-${Date.now()}`;
    const optimistic: SintoniaMessage = {
      id: tempId,
      channel_id: channelId,
      sender_id: currentUser.id,
      text_content: text || null,
      attachment_url: attachmentUrl,
      parent_id: parentId,
      created_at: new Date().toISOString(),
      profiles: currentUser,
    };
    setMessages((prev) => [...prev, optimistic]);

    try {
      const res = await fetch('/api/sintonia', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'send_message',
          channelId,
          textContent: text || null,
          attachmentUrl,
          parentId,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success || !data.message) {
        throw new Error(data.error || 'Não foi possível enviar a mensagem.');
      }
      setErrorBanner(null);
      setMessages((prev) => prev.map((m) => (m.id === tempId ? data.message : m)));
      void loadChannels(false);
      notifySync();
      return true;
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setErrorBanner(err instanceof Error ? err.message : 'Erro ao enviar mensagem.');
      return false;
    } finally {
      if (isThread) setIsSendingThread(false);
      else setIsSending(false);
    }
  };

  const deleteMessage = async (messageId: string) => {
    const prevMessages = messages;
    setMessages((prev) => prev.filter((m) => m.id !== messageId && m.parent_id !== messageId));
    if (activeThreadId === messageId) setActiveThreadId(null);
    try {
      const res = await fetch('/api/sintonia', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete_message', messageId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.error || 'Falha ao excluir mensagem.');
      void loadChannels(false);
      notifySync();
    } catch (err) {
      setMessages(prevMessages);
      setErrorBanner(err instanceof Error ? err.message : 'Não foi possível excluir.');
    }
  };

  const toggleReaction = async (messageId: string, emoji: string) => {
    if (!currentUser) return;
    setReactions((prev) => {
      const bucket = { ...(prev[messageId] || {}) };
      const cur = bucket[emoji] || { emoji, count: 0, users: [], reacted: false };
      if (cur.reacted) {
        const nextCount = Math.max(0, cur.count - 1);
        if (nextCount === 0) delete bucket[emoji];
        else bucket[emoji] = { ...cur, count: nextCount, users: cur.users.filter((u) => u !== currentUser.id), reacted: false };
      } else {
        bucket[emoji] = { emoji, count: cur.count + 1, users: [...cur.users, currentUser.id], reacted: true };
      }
      return { ...prev, [messageId]: bucket };
    });
    try {
      await fetch('/api/sintonia', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'react', messageId, emoji }),
      });
    } catch {
      if (activeChannelId) void loadMessages(activeChannelId, true);
    }
  };

  const uploadAttachment = async (file: File) => {
    if (!activeChannelId) return;
    setIsUploading(true);
    try {
      const fd = new FormData();
      fd.append('bucket', 'chat_attachments');
      fd.append('path', `${activeChannelId}/${Date.now()}_${file.name.replace(/\s+/g, '_')}`);
      fd.append('file', file);
      const res = await fetch('/api/storage/upload', { method: 'POST', body: fd });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error?.message || 'Falha no upload.');
      const url = json.data?.publicUrl || `/api/storage/file/chat_attachments/${json.data?.path}`;
      setPendingAttachment({ url, name: file.name });
      setErrorBanner(null);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Não foi possível anexar o arquivo.');
    } finally {
      setIsUploading(false);
    }
  };

  const openDm = async (targetUserId: string) => {
    const res = await fetch('/api/sintonia', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'create_or_get_dm', targetUserId }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) throw new Error(data.error || 'Falha ao abrir conversa.');
    await loadChannels(false);
    setActiveChannelId(data.channel.id);
  };

  const createChannel = async (name: string, description: string) => {
    const res = await fetch('/api/sintonia', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'create_channel', name, description }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) throw new Error(data.error || 'Falha ao criar canal.');
    await loadChannels(false);
    setActiveChannelId(data.channel.id);
  };

  const saveVibe = async (mood: string | null, songId: string | null) => {
    const res = await fetch('/api/sintonia', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'update_jam', mood, songId }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) throw new Error(data.error || 'Falha ao atualizar vibe.');
    await loadChannels(false);
  };

  const activeChannel = useMemo(
    () => [...corporateChannels, ...dmChannels, ...clientChannels].find((c) => c.id === activeChannelId) || null,
    [corporateChannels, dmChannels, clientChannels, activeChannelId]
  );

  const activeThreadPost = useMemo(
    () => (activeThreadId ? messages.find((m) => m.id === activeThreadId) || null : null),
    [messages, activeThreadId]
  );

  return {
    isLoading, errorBanner, setErrorBanner,
    currentUser, teamMembers,
    corporateChannels, dmChannels, clientChannels,
    activeChannelId, setActiveChannelId, activeChannel, unreadCounts,
    messages, reactions, isFetchingMessages,
    composerText, setComposerText, isSending, isUploading,
    replyingTo, setReplyingTo, pendingAttachment, setPendingAttachment,
    activeThreadPost, activeThreadId, setActiveThreadId, isSendingThread,
    sendMessage, deleteMessage, toggleReaction, uploadAttachment,
    openDm, createChannel, saveVibe,
  };
}
