# Chatbox frontend (monorepo)

- `apps/client` : chat website (local: http://localhost:5173)
- `apps/admin` : admin panel (local: http://localhost:5174)
- `packages/shared` : common code, CSS, WebSocket wrapper

## Local
Age backend chalu koro (http://localhost:8787), tarpor:

    npm install
    npm run dev

## Cloudflare e deploy
1. Backend age deploy koro (tar README dekho) ar link ta copy koro.
2. `apps/client` ar `apps/admin` duitatei `.env.example` copy kore `.env.production` banao, backend er link boshao (sheshe `/` chara).
3. Root folder theke:

       npx wrangler login
       npm run deploy:client
       npm run deploy:admin

4. Je duita link pabe seta backend er `wrangler.jsonc` er `ORIGINS` e boshiye backend abar deploy koro.
