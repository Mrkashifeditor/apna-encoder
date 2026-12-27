// Apna free encoder — German loop video -> YouTube RTMP, ffmpeg se.
// Stream key sirf form se aati hai, memory + stream.env (chmod 600) mein rehti hai,
// log/page/chat mein kabhi nahi dikhti.
const http = require('http');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DIR = path.join(__dirname, '..');
const VIDEO = process.env.LOOP_VIDEO || path.join(DIR, 'german-loop-small.mp4');
const ENV_FILE = path.join(DIR, 'stream.env');
const PORT = process.env.PORT || 8791;
// Owner access code: env se, warna pehli dafa banta hai aur access-code.txt (600) mein save.
let ACCESS = process.env.ENCODER_ACCESS_CODE || '';
const CODE_FILE = path.join(__dirname, 'access-code.txt');
if (!ACCESS) {
  if (fs.existsSync(CODE_FILE)) ACCESS = fs.readFileSync(CODE_FILE, 'utf8').trim();
  else { ACCESS = crypto.randomBytes(6).toString('hex'); fs.writeFileSync(CODE_FILE, ACCESS, { mode: 0o600 }); }
}

let ff = null, startedAt = null, restartTimer = null, wantRun = false, lastLog = [];
function log(line) {
  const clean = String(line).replace(/rtmp:\/\/\S+/g, 'rtmp://[hidden]').slice(0, 300);
  lastLog.push(new Date().toISOString() + ' ' + clean);
  if (lastLog.length > 40) lastLog.shift();
}
function startEncoder(rtmp, key) {
  wantRun = true;
  const dest = rtmp.replace(/\/$/, '') + '/' + key;
  const args = ['-hide_banner', '-loglevel', 'warning', '-re', '-stream_loop', '-1', '-i', VIDEO,
    '-vf', 'scale=1280:720,fps=30,format=yuv420p',
    '-c:v', 'libx264', '-preset', 'veryfast', '-b:v', '2500k', '-maxrate', '2500k', '-bufsize', '5000k',
    '-g', '60', '-keyint_min', '60', '-c:a', 'aac', '-b:a', '128k', '-ar', '44100',
    '-f', 'flv', dest];
  ff = spawn('ffmpeg', args);
  startedAt = Date.now();
  log('encoder start, pid ' + ff.pid);
  ff.stderr.on('data', d => String(d).split('\n').filter(Boolean).forEach(log));
  ff.on('exit', (code) => {
    log('encoder band, code ' + code);
    ff = null;
    if (wantRun) { log('10s mein restart'); restartTimer = setTimeout(() => startEncoder(rtmp, key), 10000); }
  });
}
function stopEncoder() {
  wantRun = false;
  if (restartTimer) clearTimeout(restartTimer);
  if (ff) ff.kill('SIGTERM');
  startedAt = null;
}

const page = `<!doctype html><meta name=viewport content="width=device-width,initial-scale=1">
<title>Apna Encoder</title><body style="font-family:sans-serif;background:#111;color:#eee;padding:20px;max-width:520px;margin:auto">
<h2>🔴 Apna Free Encoder</h2><p id=s>Status check ho raha hai…</p>
<label>Access code<br><input id=c type=password style="width:100%;padding:10px"></label><br><br>
<label>RTMP URL<br><input id=r value="rtmp://a.rtmp.youtube.com/live2" style="width:100%;padding:10px"></label><br><br>
<label>Stream key<br><input id=k type=password autocomplete=off style="width:100%;padding:10px"></label><br><br>
<button onclick="go('start')" style="padding:12px 24px;background:#c00;color:#fff;border:0">▶ Live Chalao</button>
<button onclick="go('stop')" style="padding:12px 24px">■ Band Karo</button>
<pre id=l style="white-space:pre-wrap;font-size:12px;color:#9c9"></pre>
<script>
async function go(a){const r=await fetch('/'+a,{method:'POST',headers:{'Content-Type':'application/json'},
body:JSON.stringify({code:c.value,rtmp:r.value,key:k.value})});alert(await r.text());tick();}
async function tick(){const j=await (await fetch('/status')).json();
s.textContent=j.running?('🟢 LIVE chal raha hai, '+Math.round(j.uptimeSec/60)+' minute se'):'⚪ Band hai';
l.textContent=j.log.join('\\n');}
tick();setInterval(tick,5000);
</script>`;

http.createServer((req, res) => {
  if (req.url === '/') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end(page); }
  if (req.url === '/status') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ running: !!ff, uptimeSec: startedAt ? (Date.now() - startedAt) / 1000 : 0, log: lastLog.slice(-12) }));
  }
  if (req.method === 'POST' && (req.url === '/start' || req.url === '/stop')) {
    let body = '';
    req.on('data', d => body += d);
    req.on('end', () => {
      let j = {}; try { j = JSON.parse(body); } catch {}
      if (j.code !== ACCESS) { res.writeHead(403); return res.end('Access code galat hai'); }
      if (req.url === '/stop') { stopEncoder(); return res.end('Encoder band kar diya'); }
      const rtmp = String(j.rtmp || '').trim(), key = String(j.key || '').trim();
      if (!/^rtmps?:\/\//.test(rtmp) || key.length < 8) { res.writeHead(400); return res.end('RTMP URL ya stream key theek nahi'); }
      if (ff) return res.end('Pehle se chal raha hai');
      fs.writeFileSync(ENV_FILE, `YT_RTMP_URL=${rtmp}\nYT_STREAM_KEY=${key}\n`, { mode: 0o600 });
      startEncoder(rtmp, key);
      res.end('Encoder chal gaya, Studio mein preview check karo');
    });
    return;
  }
  res.writeHead(404); res.end('not found');
}).listen(PORT, () => log('encoder page port ' + PORT));
