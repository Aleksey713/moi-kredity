-- Расписание ежедневной отправки email-напоминаний о дате платежа.
-- Требуется расширения pg_cron и pg_net: Dashboard → Database → Extensions → включить оба.
-- Перед запуском замените <PROJECT_REF> и <SERVICE_ROLE_KEY> реальными значениями.
-- Время 06:00 UTC = 09:00 МСК. Порог напоминания задаётся секретом функции REMINDER_DAYS (по умолчанию 3 дня).

select cron.schedule(
  'send-payment-reminders',
  '0 6 * * *',
  $$
  select net.http_post(
    url := 'https://<PROJECT_REF>.supabase.co/functions/v1/send-payment-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer <SERVICE_ROLE_KEY>'
    ),
    body := '{}'::jsonb
  );
  $$
);

-- Проверить расписание: select * from cron.job;
-- Удалить расписание:   select cron.unschedule('send-payment-reminders');
-- Ручной запуск:  вызовите функцию из Dashboard → Edge Functions → send-payment-reminders → Invoke,
--                либо curl -X POST 'https://<PROJECT_REF>.supabase.co/functions/v1/send-payment-reminders' \
--                  -H 'Authorization: Bearer <SERVICE_ROLE_KEY>' -H 'Content-Type: application/json' -d '{}'
