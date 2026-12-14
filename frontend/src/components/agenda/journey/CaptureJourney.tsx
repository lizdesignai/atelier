// src/components/agenda/journey/CaptureJourney.tsx
'use client';

import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { useSession } from '@/hooks/useSession';
import { useCaptureJourney, type JourneyStep } from './useCaptureJourney';
import { Choice, Continue, LineInput, Question } from './ui';
import { EventPoster } from './Events';
import { MonthCalendar } from './MonthCalendar';

const fmtDate = (d: string) =>
  new Date(`${d}T12:00:00-03:00`).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });

function greeting() {
  const h = Number(new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', hour12: false, timeZone: 'America/Sao_Paulo' }).format(new Date()));
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
}

export function CaptureJourney() {
  const { data: session } = useSession();
  const j = useCaptureJourney();
  const firstName = (session?.user?.nome || '').trim().split(/\s+/)[0] || '';
  const phoneOk = j.phone.replace(/\D/g, '').length >= 10;

  useEffect(() => {
    if (j.step === 'day' && j.monthDays.length === 0 && !j.loadingMonth) void j.loadMonth(j.yearMonth);
  }, [j.step, j.monthDays.length, j.loadingMonth, j.yearMonth, j.loadMonth]);

  if (j.loading || !j.offer) {
    return <div className="flex-1 grid place-items-center"><Loader2 className="animate-spin" size={22} /></div>;
  }

  const noOffer = !j.offer.photo && !j.offer.video && !j.offer.collectiveOpen;
  // Só uma modalidade disponível: a etapa de escolha some, mas deixamos explícito que a captação é exclusiva dela.
  const soloWord = j.offer.photo && !j.offer.video ? 'fotografia' : j.offer.video && !j.offer.photo ? 'vídeo' : null;
  const modalityTag = j.modality === 'video' ? 'VÍDEO' : 'FOTOGRAFIA';

  const views: Record<JourneyStep, React.ReactNode> = {
    welcome: (
      <>
        <Question
          title={<>{greeting()}{firstName && <>, <em className="italic">{firstName}</em></>}.<br />O que vamos criar juntos?</>}
        />
        {noOffer ? (
          <p className="font-roboto text-2xl sm:text-3xl leading-snug text-[var(--color-atelier-grafite)]/85">
            Estamos organizando nossa agenda de captações. Volte em breve.
          </p>
        ) : (
          <div>
            {(j.offer.photo || j.offer.video) && (
              <Choice index={1} title="Uma captação só minha" hint={soloWord ? `Captação exclusiva em ${soloWord}. Você escolhe o dia, a hora e o local.` : 'Você escolhe o dia, a hora e o local.'} onClick={() => j.chooseKind('individual')} />
            )}
            {j.offer.collectiveOpen && (
              <Choice index={2} title="Participar de um dia coletivo" hint="Eventos com vagas limitadas, de 40 minutos cada." onClick={() => j.chooseKind('collective')} />
            )}
          </div>
        )}
      </>
    ),
    type: (
      <>
        <Question eyebrow="O QUE VAMOS REGISTRAR" title={<>Foto ou <em className="italic">vídeo</em>?</>} />
        {j.offer.photo && <Choice index={1} title="Fotografia" hint="Retratos, produtos, bastidores e editorial." onClick={() => j.chooseModality('photo')} />}
        {j.offer.video && <Choice index={2} title="Vídeo" hint="Reels, depoimentos e conteúdo audiovisual." onClick={() => j.chooseModality('video')} />}
      </>
    ),
    who: (
      <>
        <Question eyebrow={`CAPTAÇÃO EM ${modalityTag}`} title={<>Escolha quem estará <em className="italic">com você</em>.</>} />
        {j.specialists.map((s, i) => (
          <Choice
            key={s.id}
            index={i + 1}
            title={s.name.split(' ')[0]}
            hint={s.bio_short || s.cargo || undefined}
            active={j.staffId === s.id}
            onClick={() => { j.setStaffId(s.id); j.go('day'); }}
          />
        ))}
      </>
    ),
    day: (
      <>
        <Question eyebrow={`QUANDO · CAPTAÇÃO EM ${modalityTag}`} title={<>Qual dia fica <em className="italic">melhor</em> para você?</>} hint={soloWord ? `Esta agenda é exclusiva para captação em ${soloWord}.` : undefined} />
        <div className="grid md:grid-cols-[minmax(0,26rem)_1fr] gap-10">
          <MonthCalendar
            yearMonth={j.yearMonth}
            days={j.monthDays}
            loading={j.loadingMonth}
            selected={j.date}
            minMonth={new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }).slice(0, 7)}
            onMonth={j.loadMonth}
            onPick={j.chooseDate}
          />
          {j.date && (
            <div>
              <p className="font-roboto text-lg capitalize text-[var(--color-atelier-grafite)]/60 mb-4">{fmtDate(j.date)}</p>
              {j.loadingTimes ? (
                <p className="font-roboto text-lg text-[var(--color-atelier-grafite)]/50">Buscando horários…</p>
              ) : j.times.length === 0 ? (
                <p className="font-roboto text-lg text-[var(--color-atelier-grafite)]/60">Sem horários livres neste dia. Escolha outra data.</p>
              ) : (
                <div className="flex flex-wrap gap-x-8 gap-y-4">
                  {j.times.map(t => (
                    <button key={t.startsAt} type="button" onClick={() => { j.setTime(t); j.go('place'); }}
                      className="font-elegant text-3xl text-[var(--color-atelier-grafite)] hover:text-[var(--color-veronna-bordo)] border-b border-transparent hover:border-[var(--color-veronna-bordo)] transition-colors cursor-pointer">
                      {t.label || fmtTime(t.startsAt)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </>
    ),
    place: (
      <>
        <Question eyebrow="ONDE" title={<>Onde vamos <em className="italic">encontrar</em> você?</>} hint="Seu estúdio, loja, empresa ou um local que tenha a ver com a sua marca." />
        <div className="space-y-6">
          <LineInput value={j.placeName} onChange={j.setPlaceName} placeholder="Nome do local" />
          <LineInput value={j.placeAddress} onChange={j.setPlaceAddress} placeholder="Endereço ou ponto de referência" autoFocus={false} onEnter={() => j.placeName.trim() && j.go('brief')} />
        </div>
        <Continue onClick={() => j.go('brief')} disabled={!j.placeName.trim()}>Continuar</Continue>
      </>
    ),
    brief: (
      <>
        <Question eyebrow="O CONTEÚDO" title={<>Conte o que você <em className="italic">imagina</em>.</>} hint="Objetivo, referências, figurino. Quanto mais claro, melhor o resultado." />
        <LineInput multiline value={j.notes} onChange={j.setNotes} placeholder="Escreva aqui…" />
        <Continue onClick={() => j.go('phone')}>{j.notes.trim() ? 'Continuar' : 'Pular'}</Continue>
      </>
    ),
    phone: (
      <>
        <Question eyebrow="ÚLTIMO PASSO" title={<>Qual o seu <em className="italic">WhatsApp</em>?</>} hint="É por ele que nossa equipe confirma o seu horário." />
        <LineInput inputMode="tel" value={j.phone} onChange={j.setPhone} placeholder="(11) 90000-0000" onEnter={() => phoneOk && j.go('review')} />
        <Continue onClick={() => j.go('review')} disabled={!phoneOk}>Revisar</Continue>
      </>
    ),
    events: (
      <>
        <Question eyebrow="DIAS COLETIVOS" title={<>Escolha o seu <em className="italic">dia</em>.</>} />
        <div className="space-y-6">
          {j.events.map(e => (
            <EventPoster key={e.id} event={e} onPick={() => { j.setEventId(e.id); j.go('slot'); }} />
          ))}
        </div>
      </>
    ),
    slot: (
      <>
        <Question eyebrow={(j.selectedEvent?.title || 'Captação coletiva').toUpperCase()} title={<>Qual <em className="italic">horário</em> é o seu?</>} hint="Cada participante tem 40 minutos." />
        <div className="flex flex-wrap gap-x-9 gap-y-5">
          {j.selectedEvent?.slots.map(s => (
            <button key={s.index} type="button" disabled={s.taken} onClick={() => { j.setSlotIndex(s.index); j.go('phone'); }}
              className="font-elegant text-3xl sm:text-4xl text-[var(--color-atelier-grafite)] hover:text-[var(--color-veronna-bordo)] disabled:opacity-25 disabled:line-through disabled:cursor-not-allowed transition-colors cursor-pointer">
              {fmtTime(s.startsAt)}
            </button>
          ))}
        </div>
      </>
    ),
    review: (() => {
      const slot = j.selectedEvent?.slots.find(s => s.index === j.slotIndex);
      const rows: Array<[string, string]> = j.kind === 'collective'
        ? [
            ['Evento', j.selectedEvent?.title || 'Captação coletiva'],
            ['Quando', slot ? `${fmtDate(j.selectedEvent!.date)}, ${fmtTime(slot.startsAt)}` : ''],
            ['Onde', [j.selectedEvent?.locationName, j.selectedEvent?.locationAddress].filter(Boolean).join(' · ')],
            ['WhatsApp', j.phone],
          ]
        : [
            ['Captação', j.modality === 'video' ? 'Vídeo' : 'Fotografia'],
            ['Com', j.selectedStaff ? j.selectedStaff.name.split(' ')[0] : (j.offer.defaultStaffName || '').split(' ')[0]],
            ['Quando', j.time ? `${fmtDate(j.date)}, ${fmtTime(j.time.startsAt)}` : ''],
            ['Onde', [j.placeName, j.placeAddress].filter(Boolean).join(' · ')],
            ['WhatsApp', j.phone],
          ];
      return (
        <>
          <Question eyebrow="CONFIRA" title={<>Está tudo <em className="italic">certo</em>?</>} />
          <dl>
            {rows.filter(r => r[1]).map(([k, v]) => (
              <div key={k} className="flex gap-6 py-4 border-t border-[var(--color-atelier-grafite)]/15 last:border-b">
                <dt className="font-elegant text-[11px] tracking-[0.28em] text-[var(--color-atelier-grafite)]/50 w-24 shrink-0 pt-1.5">{k.toUpperCase()}</dt>
                <dd className="font-roboto text-xl sm:text-2xl text-[var(--color-atelier-grafite)] capitalize-first">{v}</dd>
              </div>
            ))}
          </dl>
          {j.error && <p className="font-roboto text-lg text-[var(--color-veronna-bordo)] mt-5">{j.error}</p>}
          <Continue onClick={j.submit} busy={j.busy}>Enviar pedido</Continue>
        </>
      );
    })(),
    done: (
      <>
        <Question eyebrow="PEDIDO ENVIADO" title={<>Recebemos, <em className="italic">{firstName || 'obrigado'}</em>.</>}
          hint="Nossa equipe vai falar com você no WhatsApp para confirmar. Seu horário já está reservado." />
        {j.receiptCode && (
          <div className="grid sm:grid-cols-[minmax(0,15rem)_1fr] gap-8 items-start mb-10">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/bookings/receipt?code=${encodeURIComponent(j.receiptCode)}`} alt="Comprovante do agendamento" className="w-full shadow-[0_18px_50px_rgba(0,0,0,0.12)]" />
            <div>
              <p className="font-elegant text-xl mb-3">Salve o seu comprovante</p>
              <p className="font-roboto text-lg leading-snug text-[var(--color-atelier-grafite)]/80">
                Tire um print desta tela agora e guarde na galeria do celular. Nele estão o dia, a hora, o local e com quem será a sua captação.
              </p>
              <p className="font-roboto text-base text-[var(--color-atelier-grafite)]/60 mt-3">
                Enviamos a mesma imagem para o seu e-mail.
              </p>
              <a href={`/api/bookings/receipt?code=${encodeURIComponent(j.receiptCode)}&download=1`} className="inline-block mt-4 font-roboto text-lg underline underline-offset-4 hover:text-[var(--color-veronna-bordo)]">
                Baixar imagem
              </a>
            </div>
          </div>
        )}
        <button type="button" onClick={() => window.location.reload()} className="font-roboto text-lg underline underline-offset-4 text-[var(--color-atelier-grafite)]/70 hover:text-[var(--color-veronna-bordo)] cursor-pointer">
          Fazer outro pedido
        </button>
      </>
    ),
  };

  return (
    <div className="relative w-full flex-1 h-full min-h-0 flex flex-col">
      <div className="absolute top-0 inset-x-0 h-px bg-[var(--color-atelier-grafite)]/10">
        <motion.div className="h-px bg-[var(--color-veronna-bordo)]" animate={{ width: `${Math.round(j.progress * 100)}%` }} transition={{ duration: 0.5 }} />
      </div>
      <div className="h-12 shrink-0 flex items-center px-1">
        {j.canGoBack && j.step !== 'done' && (
          <button type="button" onClick={j.back} className="inline-flex items-center gap-2 font-roboto text-base text-[var(--color-atelier-grafite)]/60 hover:text-[var(--color-atelier-grafite)] cursor-pointer">
            <ArrowLeft size={15} /> Voltar
          </button>
        )}
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
        <div className="min-h-full w-full max-w-2xl mx-auto px-5 py-8 sm:py-14 flex flex-col justify-center">
          <AnimatePresence mode="wait">
            <motion.div key={j.step} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.32, ease: 'easeOut' }}>
              {views[j.step]}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}


