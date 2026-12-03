-- 007_tessera_reconcile_residual_focus_time.sql
-- Reconciliação integral do saldo histórico de minutos do Focus (tasks.actual_time) sem sessão correspondente
-- em tessera_work_sessions / work_sessions, preservando 100% da paridade contábil e blindando triggers contra perda de saldo legado.

-- 1. Desabilitar temporariamente os triggers de sessão durante o backfill em lote para evitar cascata redundante
ALTER TABLE public.work_sessions DISABLE TRIGGER trg_work_sessions_sync_to_tessera;
ALTER TABLE public.tessera_work_sessions DISABLE TRIGGER trg_tessera_sessions_sync_to_work_session;

-- 2. Criar sessões reconciliadas para todas as demandas com responsável válido onde actual_minutes / actual_time > soma das sessões
WITH session_sums AS (
  SELECT work_item_id, COALESCE(SUM(minutes), 0)::int AS sum_mins
  FROM public.tessera_work_sessions
  WHERE ended_at IS NOT NULL
  GROUP BY work_item_id
),
residual_items AS (
  SELECT
    gen_random_uuid() AS new_session_id,
    w.id AS work_item_id,
    COALESCE(w.owner_id, t.assigned_to) AS resolved_user_id,
    LEAST(
      GREATEST(COALESCE(w.actual_minutes, 0), COALESCE(t.actual_time, 0)) - COALESCE(ss.sum_mins, 0),
      480
    )::int AS delta_mins,
    COALESCE(w.completed_at, t.completed_at, w.updated_at, t.updated_at, w.created_at, NOW()) AS ref_end_at
  FROM public.tessera_work_items w
  LEFT JOIN public.tasks t ON t.id = w.id
  LEFT JOIN session_sums ss ON ss.work_item_id = w.id
  WHERE GREATEST(COALESCE(w.actual_minutes, 0), COALESCE(t.actual_time, 0)) > COALESCE(ss.sum_mins, 0)
    AND COALESCE(w.owner_id, t.assigned_to) IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.profiles p WHERE p.id = COALESCE(w.owner_id, t.assigned_to)
    )
),
ins_tws AS (
  INSERT INTO public.tessera_work_sessions (
    id, work_item_id, user_id, started_at, ended_at, minutes, capped, source, legacy_session_id, created_at
  )
  SELECT
    r.new_session_id,
    r.work_item_id,
    r.resolved_user_id,
    r.ref_end_at - (r.delta_mins * interval '1 minute'),
    r.ref_end_at,
    r.delta_mins,
    false,
    'legacy_backfill',
    r.new_session_id,
    r.ref_end_at
  FROM residual_items r
  WHERE r.delta_mins > 0
  RETURNING id, work_item_id, user_id, started_at, ended_at, minutes
)
INSERT INTO public.work_sessions (
  id, task_id, user_id, start_time, end_time, duration_minutes, data_log
)
SELECT
  i.id,
  i.work_item_id,
  i.user_id,
  i.started_at,
  i.ended_at,
  i.minutes,
  (i.started_at AT TIME ZONE 'America/Sao_Paulo')::date
FROM ins_tws i
WHERE EXISTS (SELECT 1 FROM public.tasks t WHERE t.id = i.work_item_id)
ON CONFLICT (id) DO NOTHING;

-- 3. Consolidar actual_minutes e actual_time preservando eventual saldo histórico de itens antigos sem owner
WITH session_totals AS (
  SELECT work_item_id, COALESCE(SUM(minutes), 0)::int AS total_mins
  FROM public.tessera_work_sessions
  WHERE ended_at IS NOT NULL
  GROUP BY work_item_id
)
UPDATE public.tessera_work_items w
SET actual_minutes = GREATEST(st.total_mins, COALESCE(w.actual_minutes, 0))
FROM session_totals st
WHERE w.id = st.work_item_id;

UPDATE public.tasks t
SET actual_time = GREATEST(COALESCE(t.actual_time, 0), COALESCE(w.actual_minutes, 0))
FROM public.tessera_work_items w
WHERE t.id = w.id
  AND COALESCE(t.actual_time, 0) IS DISTINCT FROM GREATEST(COALESCE(t.actual_time, 0), COALESCE(w.actual_minutes, 0));

UPDATE public.tessera_work_items w
SET actual_minutes = GREATEST(COALESCE(w.actual_minutes, 0), COALESCE(t.actual_time, 0))
FROM public.tasks t
WHERE w.id = t.id
  AND COALESCE(w.actual_minutes, 0) IS DISTINCT FROM GREATEST(COALESCE(w.actual_minutes, 0), COALESCE(t.actual_time, 0));

-- 4. Atualizar funções de trigger para nunca sobrescrever a menor saldos históricos não atribuídos
CREATE OR REPLACE FUNCTION public.fn_sync_work_session_to_tessera()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
DECLARE
  v_item_id uuid;
  v_user_exists boolean;
  v_item_exists boolean;
  v_calc_minutes int;
  v_sess_sum int;
BEGIN
  IF pg_trigger_depth() > 1 THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
  END IF;

  IF TG_OP = 'DELETE' THEN
    v_item_id := OLD.task_id;
    DELETE FROM public.tessera_work_sessions
    WHERE id = OLD.id OR legacy_session_id = OLD.id;
  ELSE
    v_item_id := NEW.task_id;
    v_calc_minutes := COALESCE(NEW.duration_minutes, 0);

    SELECT EXISTS(SELECT 1 FROM public.profiles WHERE id = NEW.user_id) INTO v_user_exists;
    SELECT EXISTS(SELECT 1 FROM public.tessera_work_items WHERE id = NEW.task_id) INTO v_item_exists;

    IF v_user_exists AND v_item_exists THEN
      INSERT INTO public.tessera_work_sessions (
        id, work_item_id, user_id, started_at, ended_at, minutes, source, legacy_session_id
      ) VALUES (
        NEW.id,
        NEW.task_id,
        NEW.user_id,
        COALESCE(NEW.start_time, NOW()),
        NEW.end_time,
        v_calc_minutes,
        'focus_timer',
        NEW.id
      )
      ON CONFLICT (id) DO UPDATE SET
        work_item_id = EXCLUDED.work_item_id,
        user_id = EXCLUDED.user_id,
        started_at = EXCLUDED.started_at,
        ended_at = EXCLUDED.ended_at,
        minutes = EXCLUDED.minutes,
        legacy_session_id = EXCLUDED.legacy_session_id;
    END IF;
  END IF;

  IF v_item_id IS NOT NULL THEN
    SELECT COALESCE(SUM(minutes), 0)::int INTO v_sess_sum
    FROM public.tessera_work_sessions
    WHERE work_item_id = v_item_id AND ended_at IS NOT NULL;

    IF TG_OP = 'DELETE' THEN
      UPDATE public.tessera_work_items w
      SET actual_minutes = GREATEST(v_sess_sum, GREATEST(0, COALESCE(w.actual_minutes, 0) - COALESCE(OLD.duration_minutes, 0)))
      WHERE w.id = v_item_id;
    ELSE
      UPDATE public.tessera_work_items w
      SET actual_minutes = GREATEST(v_sess_sum, COALESCE(w.actual_minutes, 0))
      WHERE w.id = v_item_id;
    END IF;

    UPDATE public.tasks t
    SET actual_time = (
      SELECT COALESCE(actual_minutes, 0)
      FROM public.tessera_work_items
      WHERE id = v_item_id
    )
    WHERE t.id = v_item_id;
  END IF;

  IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fn_sync_tessera_session_to_work_session()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
DECLARE
  v_item_id uuid;
  v_task_exists boolean;
  v_calc_minutes int;
  v_sess_sum int;
BEGIN
  IF pg_trigger_depth() > 1 THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
  END IF;

  IF TG_OP = 'DELETE' THEN
    v_item_id := OLD.work_item_id;
    DELETE FROM public.work_sessions
    WHERE id = OLD.id OR id = OLD.legacy_session_id;
  ELSE
    v_item_id := NEW.work_item_id;
    v_calc_minutes := COALESCE(NEW.minutes, 0);

    SELECT EXISTS(SELECT 1 FROM public.tasks WHERE id = NEW.work_item_id) INTO v_task_exists;

    IF v_task_exists THEN
      INSERT INTO public.work_sessions (
        id, task_id, user_id, start_time, end_time, duration_minutes, data_log
      ) VALUES (
        NEW.id,
        NEW.work_item_id,
        NEW.user_id,
        COALESCE(NEW.started_at, NOW()),
        NEW.ended_at,
        v_calc_minutes,
        COALESCE((NEW.started_at AT TIME ZONE 'America/Sao_Paulo')::date, CURRENT_DATE)
      )
      ON CONFLICT (id) DO UPDATE SET
        task_id = EXCLUDED.task_id,
        user_id = EXCLUDED.user_id,
        start_time = EXCLUDED.start_time,
        end_time = EXCLUDED.end_time,
        duration_minutes = EXCLUDED.duration_minutes,
        data_log = EXCLUDED.data_log;
    END IF;
  END IF;

  IF v_item_id IS NOT NULL THEN
    SELECT COALESCE(SUM(minutes), 0)::int INTO v_sess_sum
    FROM public.tessera_work_sessions
    WHERE work_item_id = v_item_id AND ended_at IS NOT NULL;

    IF TG_OP = 'DELETE' THEN
      UPDATE public.tessera_work_items w
      SET actual_minutes = GREATEST(v_sess_sum, GREATEST(0, COALESCE(w.actual_minutes, 0) - COALESCE(OLD.minutes, 0)))
      WHERE w.id = v_item_id;
    ELSE
      UPDATE public.tessera_work_items w
      SET actual_minutes = GREATEST(v_sess_sum, COALESCE(w.actual_minutes, 0))
      WHERE w.id = v_item_id;
    END IF;

    UPDATE public.tasks t
    SET actual_time = (
      SELECT COALESCE(actual_minutes, 0)
      FROM public.tessera_work_items
      WHERE id = v_item_id
    )
    WHERE t.id = v_item_id;
  END IF;

  IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END;
$function$;

-- 5. Reabilitar triggers
ALTER TABLE public.work_sessions ENABLE TRIGGER trg_work_sessions_sync_to_tessera;
ALTER TABLE public.tessera_work_sessions ENABLE TRIGGER trg_tessera_sessions_sync_to_work_session;
