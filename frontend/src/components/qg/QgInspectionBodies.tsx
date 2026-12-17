// src/components/qg/QgInspectionBodies.tsx
'use client';

import { Calendar, Copy, MessageCircle } from 'lucide-react';
import { FORM_LABELS } from '@/lib/briefingConstants';
import { QgDataField } from './QgBriefingContent';
import { MAPA_QUESTIONS } from './qgConstants';
import { copyTextToClipboard, getWhatsAppUrl } from './qgHelpers';

export function FormularioBody({ form }: { form: any }) {
  const dados = form.dados_completos || {};
  const clientName = dados.Nome || dados.nome || form.Nome || 'Cliente';
  const clientPhone = dados.WhatsApp || dados.whatsapp || form.WhatsApp;
  const clientEmail = dados.Email || dados.email || form.Email;
  const invest = dados.Investimento || dados.investimento;
  const vaga = dados.Ciente_Vaga || dados.ciente_vaga;
  const posts = dados.Quantidade_Posts || dados.quantidade_posts;
  const porte = dados.Porte_Empresa || dados.porte_empresa;
  const waUrl = getWhatsAppUrl(clientPhone, clientName);
  const ignored = new Set(['id', 'created_at', 'updated_at', 'lido', 'notificado', 'table_name', 'tipo', '__savedat', '_draft_id', '__currentstep']);

  return (
    <div className="flex flex-col gap-5">
      <div className="p-4 rounded-2xl bg-[var(--panel-bg)] border border-[var(--panel-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="font-semibold text-sm text-[var(--color-atelier-grafite)] block">{clientName}</span>
          <span className="text-[11px] text-[var(--color-atelier-grafite)]/60 font-mono">
            {clientEmail || 'E-mail não informado'} {clientPhone ? ` · ${clientPhone}` : ''}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {waUrl && (
            <a href={waUrl} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-full bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1.5 hover:opacity-90">
              <MessageCircle size={13} /> WhatsApp
            </a>
          )}
          <button
            type="button"
            onClick={() =>
              void copyTextToClipboard(
                `Nome: ${clientName}\nEmail: ${clientEmail || '-'}\nWhatsApp: ${clientPhone || '-'}\nInvestimento: ${invest || '-'}\nTipo: ${form.tipo}`,
                'Ficha do lead copiada!',
              )
            }
            className="px-3 py-1.5 rounded-full bg-white/80 dark:bg-white/[0.08] border border-[var(--panel-border)] text-xs font-semibold text-[var(--color-atelier-grafite)] flex items-center gap-1.5 cursor-pointer"
          >
            <Copy size={13} /> Copiar Ficha
          </button>
        </div>
      </div>

      {(invest || vaga || posts || porte) && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {invest && <QgDataField label="Investimento Estimado" value={invest} />}
          {vaga && <QgDataField label="Ciente da Vaga" value={vaga} />}
          {posts && <QgDataField label="Frequência Mensal" value={`${posts} posts`} />}
          {porte && <QgDataField label="Porte / Perfil" value={porte} />}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {Object.entries(dados).map(([key, value]) => {
          if (!value || ignored.has(key.toLowerCase())) return null;
          const label = FORM_LABELS[key] || FORM_LABELS[key.toLowerCase()] || key.replace(/_/g, ' ');
          return <QgDataField key={key} label={label} value={value} />;
        })}
      </div>
    </div>
  );
}

export function ConsultoriaBody({ lead, onSchedule }: { lead: any; onSchedule: () => void }) {
  const waUrl = getWhatsAppUrl(lead.telefone, lead.nome);
  return (
    <div className="flex flex-col gap-4">
      <div className="p-4 rounded-2xl bg-[var(--panel-bg)] border border-[var(--panel-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="font-semibold text-sm text-[var(--color-atelier-grafite)] block">{lead.nome}</span>
          <span className="text-[11px] text-[var(--color-atelier-grafite)]/60 font-mono">{lead.email} · {lead.telefone}</span>
        </div>
        <div className="flex items-center gap-2">
          {waUrl && (
            <a href={waUrl} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-full bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1.5">
              <MessageCircle size={13} /> WhatsApp
            </a>
          )}
          <button type="button" onClick={onSchedule} className="px-3 py-1.5 rounded-full bg-[var(--color-veronna-navy)] text-[#FAF7F2] text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
            <Calendar size={13} /> Agendar Reunião
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <QgDataField label="Nome do Prospect" value={lead.nome} />
        <QgDataField label="Melhor E-mail" value={lead.email} />
        <QgDataField label="WhatsApp" value={lead.telefone} />
        <QgDataField label="Instagram Informado" value={lead.instagram} />
        <QgDataField label="Nicho / Nome da Marca" value={lead.nicho} />
        <QgDataField label="Função na Empresa" value={lead.funcao_empresa} />
        <QgDataField label="Tempo de Mercado" value={lead.tempo_marca} />
        <QgDataField label="Como Conheceu o Atelier" value={lead.como_conheceu} />
      </div>

      <div className="flex flex-col gap-3">
        <QgDataField label="Objetivos da Marca (Próximos 6 meses)" value={lead.market_positioning} />
        <QgDataField label="Diferencial de Mercado" value={lead.strategic_justification} />
        <QgDataField label="Público Atual" value={lead.publico_atual} />
        <QgDataField label="Público Desejado" value={lead.publico_desejado} />
        <QgDataField label="Personalidade da Marca" value={lead.ai_stories_strategy} />
        <QgDataField label="Marcas / Referências" value={lead.ai_tone_of_voice} />
        <QgDataField label="Como a Consultoria pode Ajudar?" value={lead.ai_visual_diagnosis} />
        <QgDataField label="Possui Logotipo Atual?" value={lead.link_logo_atual} />
        <QgDataField label="Descrição da Identidade Atual" value={lead.descricao_identidade_atual} />
        <QgDataField label="Considerações Finais" value={lead.ai_brand_archetype} />
      </div>
    </div>
  );
}

export function PesquisaBody({ p }: { p: any }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="p-4 rounded-2xl bg-[var(--panel-bg)] border border-[var(--panel-border)] flex items-center justify-between">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--color-atelier-terracota)] block">
            Chance de Indicar o Studio Veronna (NPS)
          </span>
          <span className="text-xs text-[var(--color-atelier-grafite)]/75">{p.nome_cliente || 'Cliente'} · {p.email || ''}</span>
        </div>
        <span className="font-elegant text-3xl font-bold text-[var(--color-veronna-navy)] dark:text-[#FAF7F2] tabular-nums">
          {p.chance_indicar || 'N/A'}/10
        </span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <QgDataField label="Nome do Cliente" value={p.nome_cliente} />
        <QgDataField label="WhatsApp" value={p.whatsapp} />
        <QgDataField label="E-mail" value={p.email} />
        <QgDataField label="Autorizou uso como Depoimento?" value={p.autoriza_depoimento} />
      </div>
      {p.pesquisa_type === 'IDV' ? (
        <div className="flex flex-col gap-3">
          <QgDataField label="Satisfação com o Resultado" value={p.satisfacao_resultado} />
          <QgDataField label="A Nova Identidade Representa Melhor a Marca?" value={p.representa_melhor} />
          <QgDataField label="Como a Marca Passou a ser Percebida?" value={p.percepcao_marca} />
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <QgDataField label="Satisfação com o Gerenciamento" value={p.satisfacao_gerenciamento} />
          <QgDataField label="O Instagram Melhorou?" value={p.instagram_melhorou} />
          <QgDataField label="O que Mais Melhorou?" value={p.o_que_melhorou} />
        </div>
      )}
      <QgDataField label="Relato / Depoimento do Cliente" value={p.relato} />
    </div>
  );
}

export function MapaBody({ mapa }: { mapa: any }) {
  const ignored = new Set([
    'id', 'created_at', 'table_name', 'tipo', 'nome', 'Nome', 'nome_marca', 'nome_cliente',
    'whatsapp', 'WhatsApp', 'email', 'Email', 'instagram', 'Instagram', 'score_geral', 'Score_Geral',
    'score_clareza', 'Score_Clareza', 'score_autoridade', 'Score_Autoridade', 'score_percepcao',
    'Score_Percepcao', 'score_conversao', 'Score_Conversao', 'dimensao_gargalo', 'Dimensao_Gargalo', 'dados_completos',
  ]);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <QgDataField label="Nome do Cliente" value={mapa.nome_cliente || mapa.nome || mapa.Nome || mapa.nome_marca} />
        <QgDataField label="WhatsApp" value={mapa.whatsapp || mapa.WhatsApp} />
        <QgDataField label="E-mail" value={mapa.email || mapa.Email} />
        <QgDataField label="Instagram" value={mapa.instagram || mapa.Instagram} />
      </div>
      <div className="flex flex-wrap gap-2">
        <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-[var(--color-veronna-navy)] text-[#FAF7F2]">
          Score Geral: {mapa.score_geral || mapa.Score_Geral || mapa.dados_completos?.Score_Geral || '-'}
        </span>
        <span className="px-3 py-1 rounded-full text-[11px] font-semibold bg-[var(--panel-bg)] border border-[var(--panel-border)]">
          Clareza: {mapa.score_clareza || mapa.dados_completos?.Score_Clareza || '-'}
        </span>
        <span className="px-3 py-1 rounded-full text-[11px] font-semibold bg-[var(--panel-bg)] border border-[var(--panel-border)]">
          Autoridade: {mapa.score_autoridade || mapa.dados_completos?.Score_Autoridade || '-'}
        </span>
        <span className="px-3 py-1 rounded-full text-[11px] font-semibold bg-[var(--panel-bg)] border border-[var(--panel-border)]">
          Percepção: {mapa.score_percepcao || mapa.dados_completos?.Score_Percepcao || '-'}
        </span>
        <span className="px-3 py-1 rounded-full text-[11px] font-semibold bg-[var(--panel-bg)] border border-[var(--panel-border)]">
          Conversão: {mapa.score_conversao || mapa.dados_completos?.Score_Conversao || '-'}
        </span>
      </div>
      <QgDataField label="Dimensão Gargalo" value={mapa.dimensao_gargalo || mapa.dados_completos?.Dimensao_Gargalo} />
      <div className="flex flex-col gap-3">
        {Object.entries(mapa.dados_completos || mapa || {}).map(([key, value]) => {
          const qKey = key.toUpperCase();
          if (MAPA_QUESTIONS[qKey]) {
            const letter = String(value).toUpperCase() as 'A' | 'B' | 'C';
            return <QgDataField key={qKey} label={MAPA_QUESTIONS[qKey].q} value={MAPA_QUESTIONS[qKey][letter] || letter} />;
          }
          if (ignored.has(key) || ignored.has(key.toLowerCase())) return null;
          return <QgDataField key={key} label={key.replace(/_/g, ' ')} value={value} />;
        })}
      </div>
    </div>
  );
}
