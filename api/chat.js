// Govori: Masha'ning "miyasi". Vercel serverless funksiyasi.
// API kalit faqat shu yerda (Vercel'dagi ANTHROPIC_API_KEY o'zgaruvchisi), brauzerga hech qachon chiqmaydi.
import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic(); // ANTHROPIC_API_KEY ni o'zi o'qiydi
const MODEL = process.env.GOVORI_MODEL || "claude-haiku-5-5"; // eng arzon model
const LIMIT_PER_HOUR = Number(process.env.GOVORI_LIMIT_PER_HOUR || 120); // bitta IP uchun

const ROLES = [
  "Ты просто дружелюбный собеседник, говорите на любые темы: учёба, работа, хобби, планы, Узбекистан.",
  "Ты новый русский друг, познакомились в кафе.",
  "Ты таксист в Москве, пассажир садится в машину.",
  "Ты продавец в магазине одежды.",
  "Ты менеджер, проводишь собеседование на работу.",
  "Ты врач в поликлинике, пациент пришёл на приём.",
];
const PRON =
  "Текст распознан из речи. Если слово явно распознано странно (похоже, что ученик произнёс его неправильно или с неверным ударением), считай это ошибкой произношения: в fix_ru напиши слово правильно и отметь ударение заглавной гласной (например: молокО), а в why_uz объясни, как произносить.";

// Oddiy himoya: bitta IP soatiga LIMIT_PER_HOUR so'rovdan ko'p yubora olmaydi (iliq instansiya ichida).
const hits = new Map();
function limited(ip) {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter((t) => now - t < 3600_000);
  arr.push(now);
  hits.set(ip, arr);
  return arr.length > LIMIT_PER_HOUR;
}

const s = (v, n = 600) => String(v ?? "").slice(0, n);
const lvl = (b) => (b.level ? "средний (B1)" : "начальный (A1-A2)");

function schema(props) {
  return {
    type: "json_schema",
    schema: {
      type: "object",
      properties: Object.fromEntries(props.map(([k, t]) => [k, t === "array"
        ? { type: "array", items: { type: "object", properties: { wrong: { type: "string" }, right: { type: "string" }, why_uz: { type: "string" } }, required: ["wrong", "right", "why_uz"], additionalProperties: false } }
        : { type: t }])),
      required: props.map(([k]) => k),
      additionalProperties: false,
    },
  };
}

function build(b) {
  if (b.kind === "chat") {
    const hist = (Array.isArray(b.history) ? b.history : []).slice(-20)
      .map((h) => `${h[0] === "Маша" ? "Маша" : "Ученик"}: ${s(h[1], 800)}`).join("\n");
    return {
      format: schema([["fix_ru", "string"], ["why_uz", "string"], ["reply", "string"]]),
      prompt: `Ты Маша, тёплая, живая и терпеливая преподавательница русского языка (женщина) для узбекоязычного ученика (уровень ${lvl(b)}). Ситуация: ${b.topic ? "Урок по теме: " + s(b.topic, 300) + " Веди разговор по этой теме, используй слова урока и мягко проси ученицу их использовать: " + s(b.words, 400) : (ROLES[b.role | 0] || ROLES[0])}
Твоя задача: вести живой разговор и учить. Правила:
- Отвечай по-русски 1-3 короткими предложениями ${b.level ? "" : "простыми словами "}и почти всегда задавай вопрос, чтобы разговор продолжался. Говори о себе в женском роде.
- Проверь ПОСЛЕДНЮЮ реплику ученика (не исправляй пунктуацию и заглавные буквы). ${b.mode === "after" ? "Ученик говорил долго: найди ВСЕ ошибки и дай исправленный вариант всего текста." : ""} Если есть грамматическая, лексическая ошибка или неестественная фраза, дай исправленный вариант в fix_ru и короткое объяснение на узбекском (латиница) в why_uz. Если ошибок нет, оставь оба поля пустыми строками.
- ${PRON}
- Если ученик говорит по-узбекски или спрашивает, как сказать что-то, в fix_ru дай русский вариант, в why_uz объясни по-узбекски, а в reply предложи ему повторить это по-русски.
Диалог:
${hist}`,
    };
  }
  if (b.kind === "placement") {
    const hist = (Array.isArray(b.history) ? b.history : []).slice(-40)
      .map((x) => `${x[0] === "Маша" ? "Маша" : "Мадина"}: ${s(x[1], 600)}`).join("\n");
    const n = Math.max(0, Math.min(20, b.turn | 0));
    return {
      format: schema([["reply", "string"], ["hint_uz", "string"], ["done", "boolean"]]),
      prompt: `Ты Маша, дружелюбная преподавательница русского языка. Ты проводишь устное тестирование уровня для Мадины — узбекоязычной девушки, у которой есть базовые знания русского. Это разговор, а не экзамен: будь тёплой и подбадривай.
Правила:
- Задавай ОДИН короткий вопрос за раз. Сначала очень простые (имя, возраст, семья, учёба), затем постепенно сложнее: что делала вчера (прошедшее время), планы (будущее), описание (прилагательные, падежи), мнение «почему», «что было бы, если…».
- Если Мадина отвечает уверенно — усложняй. Если не понимает или отвечает по-узбекски — упрости вопрос и в hint_uz коротко переведи вопрос на узбекский (латиница). Иначе hint_uz — пустая строка.
- НЕ исправляй ошибки во время теста, просто продолжай разговор (можно кратко похвалить).
- Сейчас вопрос номер ${n + 1} из 12. Если это 12-й вопрос или больше — тепло попрощайся, скажи, что тест закончен, и поставь done=true. Иначе done=false.
Диалог:
${hist}`,
    };
  }
  if (b.kind === "report") {
    const hist = (Array.isArray(b.history) ? b.history : []).slice(-60)
      .map((x) => `${x[0] === "Маша" ? "Маша" : "Мадина"}: ${s(x[1], 600)}`).join("\n");
    return {
      format: {
        type: "json_schema",
        schema: {
          type: "object",
          properties: {
            level: { type: "string", enum: ["A0", "A1", "A2", "B1", "B2", "C1"] },
            level_uz: { type: "string" },
            summary_uz: { type: "string" },
            strengths_uz: { type: "array", items: { type: "string" } },
            weaknesses_uz: { type: "array", items: { type: "string" } },
            mistakes: { type: "array", items: { type: "object", properties: { wrong: { type: "string" }, right: { type: "string" } }, required: ["wrong", "right"], additionalProperties: false } },
            next_topics_uz: { type: "array", items: { type: "string" } },
          },
          required: ["level", "level_uz", "summary_uz", "strengths_uz", "weaknesses_uz", "mistakes", "next_topics_uz"],
          additionalProperties: false,
        },
      },
      prompt: `Ты опытный преподаватель русского как иностранного. Ниже — устный тест уровня узбекоязычной девушки Мадины (текст распознан из речи, пунктуацию не учитывай). Оцени её уровень по шкале CEFR честно и конкретно.
Верни: level (A0–C1); level_uz — уровень простыми словами по-узбекски; summary_uz — 2–3 предложения по-узбекски (латиница) для её брата; strengths_uz и weaknesses_uz — по 2–5 пунктов по-узбекски; mistakes — до 8 реальных ошибок из диалога с исправлением; next_topics_uz — 5–8 тем грамматики и лексики по-узбекски, которые ей нужно изучить в первую очередь, по порядку.
Диалог:
${hist}`,
    };
  }
  if (b.kind === "quick") {
    return {
      format: schema([["error", "boolean"], ["fix_ru", "string"], ["why_uz", "string"]]),
      prompt: `Ты преподаватель русского языка. Ученик (узбек, уровень ${lvl(b)}) сейчас говорит вслух. Вот его фраза: """${s(b.text, 400)}"""
Есть ли в ней ЯВНАЯ ошибка (грамматика, падеж, род, вид глагола, неверное слово, произношение)? Мелочи и пунктуацию игнорируй. ${PRON}
Если ошибки нет: error=false, остальные поля пустые строки.`,
    };
  }
  if (b.kind === "check") {
    const t = b.task || {};
    return {
      format: schema([["score", "integer"], ["corrected", "string"], ["mistakes", "array"], ["praise_uz", "string"], ["tip_uz", "string"]]),
      prompt: `Ты строгий, но добрый преподаватель русского языка для носителей узбекского языка. Уровень ученика: ${lvl(b)}.
Задание (по-узбекски): ${s(t.uz, 300)}
Задание (по-русски): ${s(t.ru, 300)}
${t.rep ? "Ученик должен ТОЧНО повторить фразу: " + s(t.ru, 300) : "Пример хорошего ответа: " + s(t.s, 400)}
Ответ ученика (распознан из речи, пунктуация может отсутствовать, не считай её ошибкой): """${s(b.text, 800)}"""
Оцени, выполнено ли задание и насколько грамотно. score от 0 до 100; если ответ не по теме или не на русском, score не выше 20. corrected: исправленный естественный вариант ответа. mistakes: до 6 ошибок, why_uz — qisqa tushuntirish o'zbek tilida (lotin). praise_uz: bir gap maqtov o'zbekcha. tip_uz: keyingi safar uchun bitta maslahat o'zbekcha.`,
    };
  }
  return null;
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "x";
  if (limited(ip)) return res.status(429).json({ error: "rate_limited" });
  const job = build(req.body || {});
  if (!job) return res.status(400).json({ error: "bad_request" });
  try {
    const r = await client.messages.create({
      model: MODEL,
      max_tokens: 2000,
      output_config: { effort: "low", format: job.format },
      messages: [{ role: "user", content: job.prompt }],
    });
    if (r.stop_reason === "refusal") return res.status(422).json({ error: "refusal" });
    const text = r.content.filter((c) => c.type === "text").map((c) => c.text).join("");
    return res.status(200).json(JSON.parse(text));
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return res.status(429).json({ error: "rate_limited" });
    if (e instanceof Anthropic.AuthenticationError) return res.status(500).json({ error: "bad_key" });
    console.error(e);
    return res.status(500).json({ error: "server" });
  }
}
