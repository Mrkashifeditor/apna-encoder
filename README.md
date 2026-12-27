# Apna Free Encoder
German loop video ko YouTube RTMP par 24/7 stream karta hai, ffmpeg se.
- Page kholo, access code + RTMP URL + stream key dalo, Live Chalao dabao.
- Key sirf memory + stream.env (chmod 600) mein, log mein hidden.
- Encoder ruk jaye to 10s mein khud restart.
- Deploy: Render free Docker service, ya VM par `node server.js` (port 8791).
- Note: Render free tier idle par sota hai aur CPU kam hai; 720p 2500k rakha hai. Asal 3-5 din ke liye VM par chalana behtar hai, watchdog cron sambhalta hai.
