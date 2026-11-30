// Посредник /gas без сети: подменяем https.request — Google отвечает 302 на script.googleusercontent.com, оттуда JSON (большой, сжимается)
const https = require('https'), { EventEmitter } = require('events'), zlib = require('zlib'), assert = require('assert');
const big = JSON.stringify({ ok: true, data: 'х'.repeat(5e6) }); const seen = [];
https.request = (o, cb) => { const req = new EventEmitter(); let body = '';
  req.write = d => { body += d; }; req.destroy = e => req.emit('error', e);
  req.end = () => { seen.push([o.method, o.host, o.path, body]); const res = new EventEmitter(); res.headers = {}; res.resume = () => {};
    if (o.host === 'script.google.com') { res.statusCode = 302; res.headers.location = 'https://script.googleusercontent.com/macros/echo?user_content_key=abc'; }
    else res.statusCode = 200;
    setImmediate(() => { cb(res); if (res.statusCode === 200) res.emit('data', Buffer.from(big)); res.emit('end'); }); };
  return req; };
const { handler } = require('../tbank-proxy/index.js');
(async () => {
  const r = await handler({ httpMethod: 'POST', headers: {}, body: JSON.stringify({ path: '/gas', q: '', b: '{"action":"sync"}' }) });
  assert.equal(r.statusCode, 200); assert.equal(r.headers['Access-Control-Allow-Origin'], '*');
  const j = JSON.parse(r.body); const txt = zlib.gunzipSync(Buffer.from(j.gz, 'base64')).toString('utf8');
  assert.equal(txt, big); assert.ok(r.body.length < 3.5e6, 'ответ меньше 3,5 МБ: ' + r.body.length);
  assert.deepEqual(seen.map(s => s[0] + ' ' + s[1]), ['POST script.google.com', 'GET script.googleusercontent.com']);
  assert.equal(seen[0][3], '{"action":"sync"}');
  const r2 = await handler({ httpMethod: 'POST', headers: {}, body: JSON.stringify({ path: '/gas', q: '?action=load&key=1', b: null }) });
  assert.ok(seen[2][2].endsWith('?action=load&key=1') && seen[2][0] === 'GET');
  const r3 = await handler({ httpMethod: 'POST', headers: {}, body: JSON.stringify({ path: '/gas', q: 'http://evil' }) });
  assert.equal(r3.statusCode, 400);
  const r4 = await handler({ httpMethod: 'POST', headers: {}, body: JSON.stringify({ path: '/api/v4/bank-accounts' }) });
  assert.equal(r4.statusCode, 403, 'банк без секрета — по-прежнему нельзя');
  const r5 = await handler({ httpMethod: 'OPTIONS', headers: {} }); assert.equal(r5.statusCode, 204);
  console.log('посредник /gas: всё верно, ответ', (r.body.length / 1e3 | 0), 'КБ вместо', (big.length / 1e6).toFixed(1), 'МБ');
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
