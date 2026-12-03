-- 006_tessera_time_tracking_sync.sql
-- Migração para Paridade Contábil Total e Sincronização Automática Bidirecional de Sessões de Trabalho (Focus <-> Tessera)

-- 1. Índice para consultas rápidas de vínculo legado
CREATE INDEX IF NOT EXISTS idx_tessera_work_sessions_legacy_id
  ON public.tessera_work_sessions (legacy_session_id)
  WHERE legacy_session_id IS NOT NULL;

-- 2. Backfill retroativo das sessões válidas do Focus legado para o Tessera
INSERT INTO public.tessera_work_sessions (
  id,
  work_item_id,
  user_id,
  started_at,
  ended_at,
  minutes,
  source,
  legacy_session_id,
  created_at
)
SELECT
  ws.id,
  ws.task_id,
  ws.user_id,
  COALESCE(ws.start_time, NOW()),
  ws.end_time,
  COALESCE(ws.duration_minutes, 0),
  'focus_timer',
  ws.id,
  COALESCE(ws.start_time, NOW())
FROM public.work_sessions ws
JOIN public.profiles p ON p.id = ws.user_id
JOIN public.tessera_work_items w ON w.id = ws.task_id
WHERE NOT EXISTS (
  SELECT 1 FROM public.tessera_work_sessions ts
  WHERE ts.id = ws.id OR ts.legacy_session_id = ws.id
)
ON CONFLICT (id) DO UPDATE SET
  work_item_id = EXCLUDED.work_item_id,
  user_id = EXCLUDED.user_id,
  ended_at = EXCLUDED.ended_at,
  minutes = EXCLUDED.minutes,
  legacy_session_id = EXCLUDED.legacy_session_id;

-- 3. Recalcular retroativamente actual_minutes e actual_time a partir da união de todas as sessões
WITH session_totals AS (
  SELECT
    work_item_id,
    SUM(COALESCE(minutes, 0))::int AS total_mins
  FROM public.tessera_work_sessions
  WHERE ended_at IS NOT NULL
  GROUP BY work_item_id
)
UPDATE public.tessera_work_items w
SET actual_minutes = GREATEST(st.total_mins, COALESCE(w.actual_minutes, 0))
FROM session_totals st
WHERE w.id = st.work_item_id;

UPDATE public.tasks t
SET actual_time = w.actual_minutes
FROM public.tessera_work_items w
WHERE t.id = w.id AND COALESCE(t.actual_time, 0) != COALESCE(w.actual_minutes, 0);

-- 4. Função e Trigger: work_sessions -> tessera_work_sessions
CREATE OR REPLACE FUNCTION public.fn_sync_work_session_to_tessera()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
DECLARE
  v_item_id uuid;
  v_user_exists boolean;
  v_item_exists boolean;
  v_calc_minutes int;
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

    -- Verificar integridade referencial antes de inserir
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

  -- Recalcular actual_minutes em tessera_work_items e actual_time em tasks
  IF v_item_id IS NOT NULL THEN
    UPDATE public.tessera_work_items w
    SET actual_minutes = (
      SELECT COALESCE(SUM(minutes), 0)::int
      FROM public.tessera_work_sessions
      WHERE work_item_id = v_item_id AND ended_at IS NOT NULL
    )
    WHERE w.id = v_item_id;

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

DROP TRIGGER IF EXISTS trg_work_sessions_sync_to_tessera ON public.work_sessions;
CREATE TRIGGER trg_work_sessions_sync_to_tessera
  AFTER INSERT OR UPDATE OR DELETE ON public.work_sessions
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_sync_work_session_to_tessera();

-- 5. Função e Trigger: tessera_work_sessions -> work_sessions
CREATE OR REPLACE FUNCTION public.fn_sync_tessera_session_to_work_session()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
DECLARE
  v_item_id uuid;
  v_task_exists boolean;
  v_calc_minutes int;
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
        COALESCE(NEW.started_at::date, CURRENT_DATE)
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

  -- Recalcular actual_minutes em tessera_work_items e actual_time em tasks
  IF v_item_id IS NOT NULL THEN
    UPDATE public.tessera_work_items w
    SET actual_minutes = (
      SELECT COALESCE(SUM(minutes), 0)::int
      FROM public.tessera_work_sessions
      WHERE work_item_id = v_item_id AND ended_at IS NOT NULL
    )
    WHERE w.id = v_item_id;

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

DROP TRIGGER IF EXISTS trg_tessera_sessions_sync_to_work_session ON public.tessera_work_sessions;
CREATE TRIGGER trg_tessera_sessions_sync_to_work_session
  AFTER INSERT OR UPDATE OR DELETE ON public.tessera_work_sessions
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_sync_tessera_session_to_work_session();
