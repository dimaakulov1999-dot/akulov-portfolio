export default {
  async fetch(request, env) {
    const allowedOrigin = env.ALLOWED_ORIGIN || '*';

    const corsHeaders = {
      'Access-Control-Allow-Origin': allowedOrigin,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (request.method !== 'POST') {
      return jsonResponse({ ok: false, error: 'Метод не поддерживается' }, 405, corsHeaders);
    }

    try {
      const data = await request.json();

      // Антиспам: скрытое поле-ловушка
      if (data.website) {
        return jsonResponse({ ok: true }, 200, corsHeaders);
      }

      const name = String(data.name || '').trim();
      const contact = String(data.contact || '').trim();
      const service = String(data.service || 'Не указано').trim();
      const details = String(data.details || '').trim();

      if (!name || !contact) {
        return jsonResponse(
          { ok: false, error: 'Укажите имя и контакт для связи' },
          400,
          corsHeaders
        );
      }

      const escapeHtml = (str) =>
        str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

      const text = [
        '🦈 <b>Новая заявка с сайта-портфолио</b>',
        '',
        `<b>Имя:</b> ${escapeHtml(name)}`,
        `<b>Контакт:</b> ${escapeHtml(contact)}`,
        `<b>Задача:</b> ${escapeHtml(service)}`,
        details ? `<b>Детали:</b>\n${escapeHtml(details)}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const tgResponse = await fetch(
        `https://api.telegram.org/bot${env.TG_BOT_TOKEN}/sendMessage`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: env.TG_CHAT_ID,
            text,
            parse_mode: 'HTML',
            disable_web_page_preview: true,
          }),
        }
      );

      const tgResult = await tgResponse.json();
      if (!tgResult.ok) {
        return jsonResponse(
          { ok: false, error: 'Не удалось доставить сообщение в Telegram' },
          502,
          corsHeaders
        );
      }

      return jsonResponse({ ok: true }, 200, corsHeaders);
    } catch (err) {
      return jsonResponse({ ok: false, error: 'Ошибка обработки запроса' }, 500, corsHeaders);
    }
  },
};

function jsonResponse(body, status, headers) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...headers,
    },
  });
}