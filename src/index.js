import { Bot, webhookCallback } from "grammy";

export default {
  async fetch(request, env, ctx) {
    // Инициализация бота с токеном
    const bot = new Bot("9280107808:AAEbvY8P94fg-TiRivF968UpIxVd8EPxb2I", { botInfo: JSON.parse(env.BOT_INFO) });

    // Обработка команды /start
    bot.command("start", async (ctx) => {
      const keyboard = {
        inline_keyboard: [[
          { text: "Перейти к номинациям ✨", web_app: { url: env.WEBAPP_URL } }
        ]]
      };
      const text = `👑 <b>SHGSH SLAY AWARDS 2027</b>\n\nДобро пожаловать на главную премию нашего фандома! Жми кнопку и голосуй 💜`;
      await ctx.reply(text, { reply_markup: keyboard, parse_mode: "HTML" });
    });

    // Приём данных из WebApp (когда пользователь голосует)
    bot.on("message:web_app_data", async (ctx) => {
      const data = JSON.parse(ctx.message.web_app_data.data);
      if (data.action === "vote") {
        // Сохраняем голос в базу данных D1
        await env.DB.prepare(
          "INSERT INTO votes (user_id, nomination_id, choice) VALUES (?, ?, ?) ON CONFLICT(user_id, nomination_id) DO UPDATE SET choice = ?"
        ).bind(ctx.from.id, data.nomination, data.choice, data.choice).run();

        await ctx.reply(`✅ Твой голос в номинации <b>${data.nomination}</b> за <b>${data.choice}</b> принят!`, { parse_mode: "HTML" });
      }
    });

    // Команда для админа (/results)
    bot.command("results", async (ctx) => {
      // Проверка, что пишет админ (ваш ID)
      if (ctx.from.id !== 7841131518) return;

      const { results } = await env.DB.prepare(
        "SELECT nomination_id, choice, COUNT(*) as count FROM votes GROUP BY nomination_id, choice ORDER BY count DESC"
      ).all();

      if (!results || results.length === 0) {
        return ctx.reply("Голосов пока нет.");
      }

      let text = "📊 <b>Итоги голосования:</b>\n\n";
      for (const row of results) {
        text += `• ${row.nomination_id}: ${row.choice} — ${row.count} голосов\n`;
      }
      await ctx.reply(text, { parse_mode: "HTML" });
    });

    // Обработка вебхука от Telegram
    return webhookCallback(bot, "cloudflare-mod")(request);
  }
};
