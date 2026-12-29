# Chatbox frontend (monorepo)

- `apps/client` : chat website (local: http://localhost:5173)
- `apps/admin` : admin panel (local: http://localhost:5174)
- `packages/shared` : common code, CSS, WebSocket wrapper

## Local
আগে backend চালু করুন (http://localhost:8787), তারপর:

    npm install
    npm run dev


       npx wrangler login
       npm run deploy:client
       npm run deploy:admin

4. পাওয়া link দুটো backend-এর `wrangler.jsonc`-এর `ORIGINS`-এ বসিয়ে backend আবার deploy করুন।
