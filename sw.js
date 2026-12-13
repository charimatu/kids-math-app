// オフライン用（Service Worker）。版を上げたら CACHE の名前も変える。
const CACHE = 'kids-math-v0.21.0';
// こえ ファイル（VOICEVOX）は べつの 保存場所。ファイル名が 文の ハッシュなので 中身は かわらない → 版を 上げても 消さない
const VCACHE = 'kids-math-voice';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

// こえ の 一覧（voice/index.json）を みて、まだ 保存していない ファイルを 保存する。いらなく なった ファイルは 消す
async function syncVoice(){
  try{
    const r = await fetch('./voice/index.json', {cache:'no-cache'});
    if (!r.ok) return;
    const c = await caches.open(VCACHE);
    await c.put('./voice/index.json', r.clone());
    const want = new Set(Object.values((await r.json()).files || {}).map(f => new URL('./voice/' + f, self.registration.scope).href));
    const have = await c.keys();
    for (const q of have) if (q.url.includes('/voice/') && !q.url.endsWith('/index.json') && !want.has(q.url)) await c.delete(q);
    const haveSet = new Set(have.map(q => q.url));
    for (const u of want) if (!haveSet.has(u)) { try { await c.add(u); } catch(e){} }
  }catch(e){}
}

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== VCACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()).then(() => { syncVoice(); }));
});
// ページ本体：ネットにつながれば新しい版、つながらなければ保存してある版
// こえ の 一覧：ネットにつながれば 新しい 一覧（そのとき 足りない ファイルも 保存）、つながらなければ 保存してある 一覧
// それ以外（アイコン・こえ ファイルなど）：保存してある版
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (req.mode === 'navigate'){
    e.respondWith(
      fetch(req).then(res => { const cp = res.clone(); caches.open(CACHE).then(c => c.put('./index.html', cp)); return res; })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }
  if (req.url.endsWith('/voice/index.json')){
    e.respondWith(fetch(req).then(res => { if (res.ok) e.waitUntil(syncVoice()); return res; })
      .catch(() => caches.match('./voice/index.json')));
    return;
  }
  e.respondWith(caches.match(req, {ignoreSearch:true}).then(hit => hit || fetch(req)));
});
