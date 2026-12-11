"use client";

import { ExternalLink, Trello, X } from "lucide-react";

const getTrelloEmbedUrl = (url: string) => {
  if (!url) return "";
  if (url.includes(".html")) return url;
  const match = url.match(/trello\.com\/b\/([a-zA-Z0-9]+)/);
  if (match && match[1]) return `https://trello.com/b/${match[1]}.html`;
  return url;
};

export function TrelloEmbedModal({
  entity,
  onClose,
}: {
  entity: { name: string; trelloUrl: string } | null;
  onClose: () => void;
}) {
  if (!entity?.trelloUrl) return null;

  return (
    <div className="fixed inset-0 z-[500] flex items-center justify-center px-4 md:px-10 py-10">
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm cursor-pointer"
      />
      <div className="w-full h-full max-w-[1400px] bg-gray-50 rounded-3xl shadow-2xl relative z-10 flex flex-col overflow-hidden border border-white/20">
        <div className="bg-[#0079BF] px-5 py-4 flex justify-between items-center text-white shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/20 border border-white/30 flex items-center justify-center">
              <Trello size={18} />
            </div>
            <div>
              <p className="font-bold text-sm leading-none">{entity.name}</p>
              <span className="text-[10px] uppercase tracking-widest text-white/75">
                Ambiente Trello Nativo
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.open(entity.trelloUrl, "_blank")}
              className="px-3.5 py-2 bg-white/10 hover:bg-white/20 rounded-xl text-[10px] font-bold uppercase tracking-widest flex items-center gap-1.5 border border-white/15"
            >
              <ExternalLink size={13} /> Nova Aba
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 flex items-center justify-center rounded-xl bg-white/10 hover:bg-red-500 transition-colors border border-white/15"
            >
              <X size={16} />
            </button>
          </div>
        </div>
        <div className="flex-1 w-full bg-white">
          <iframe
            src={getTrelloEmbedUrl(entity.trelloUrl)}
            className="w-full h-full border-none"
            title="Trello Board Embedded"
          />
        </div>
      </div>
    </div>
  );
}
