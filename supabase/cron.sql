-- Расписание ежедневной отправки email-напоминаний о дате платежа.
-- Требуются расширения pg_cron и pg_net (в проекте уже включены).
-- Время 06:00 UTC = 09:00 МСК. Порог напоминания задаётся секретом функции REMINDER_DAYS (по умолчанию 3 дня).
--
-- ВАЖНО: в заголовке Authorization нужен legacy JWT-ключ проекта (anon или service_role).
-- Новые ключи вида sb_secret_... шлюз Edge Functions отклоняет с "Invalid API key".
-- Подставьте ключ вместо <LEGACY_ANON_OR_SERVICE_ROLE_KEY> (не коммитьте его в git).
-- Задача сейчас настроена в БД с legacy anon-ключом (jobid 4).

select cron.schedule(
  'send-payment-reminders',
  '0 6 * * *',
  $$
  select net.http_post(
    url := 'https://epigkzfpdvjzxybtxkkw.supabase.co/functions/v1/send-payment-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer <LEGACY_ANON_OR_SERVICE_ROLE_KEY>'
    ),
    body := '{}'::jsonb
  );
  $$
);

-- Проверить расписание: select jobid, jobname, schedule, active from cron.job;
-- Удалить расписание:   select cron.unschedule('send-payment-reminders');
-- Ручной запуск: curl -X POST 'https://epigkzfpdvjzxybtxkkw.supabase.co/functions/v1/send-payment-reminders' \
--                  -H 'Authorization: Bearer <LEGACY_ANON_OR_SERVICE_ROLE_KEY>' -H 'Content-Type: application/json' -d '{}'
