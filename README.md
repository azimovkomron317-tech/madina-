# Madina — Masha bilan ruscha gaplashish

Sayt: https://govori-madina.vercel.app

Ochiq sayt: har kim, akkauntsiz, Chrome/Edge/Android/Safari'da ovoz bilan gaplasha oladi.

- Mikrofon va ovoz — brauzerning o'zida (bepul).
- Masha'ning "miyasi" — Claude API (`api/chat.js`), kalit faqat serverda turadi.
- Bitta IP soatiga 120 so'rovdan ko'p yubora olmaydi (`GOVORI_LIMIT_PER_HOUR` bilan o'zgartiriladi).

## Vercel'ga joylash

1. https://console.anthropic.com da akkaunt oching, **Billing**da balans to'ldiring (masalan 5$), **API Keys**dan kalit yarating.
2. Bu papkani GitHub'dagi repoga joylang.
3. https://vercel.com → GitHub bilan kiring → **Add New → Project** → repo'ni tanlang.
4. **Environment Variables**: `ANTHROPIC_API_KEY` = kalitingiz.
5. **Deploy**. Tayyor havola: `https://<nom>.vercel.app`.

Ixtiyoriy o'zgaruvchilar: `GOVORI_MODEL` (standart `claude-haiku-5-5`, eng arzoni), `GOVORI_LIMIT_PER_HOUR`.

Eslatma: Telegram ichidagi brauzerda mikrofon ishlamaydi — havolani Chrome'da ochish kerak.
