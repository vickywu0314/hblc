/* 检验报告 OCR 中转：H5 上传照片 → 本服务 → OCR 接口（github: vickywu0314/ocr，docs/API.md）。
   为什么需要它：OCR 接口的密钥只能放后端，而且只接收公网图片链接、不接收文件。
   照片只放在内存里，给 OCR 服务一个随机的临时链接，识别结束立即删除；不写磁盘，日志不记录内容。
   没有第三方依赖：node ocr-relay.mjs，配置全部来自环境变量（见 README）。 */
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';

const env = process.env;
const PORT = Number(env.PORT || 18091);
const OCR_API = env.OCR_API || 'http://127.0.0.1:18090/api/ocr/recognize';
const APP_ID = env.OCR_APP_ID || 'demo';
const API_KEY = env.OCR_API_KEY;
const PUBLIC_BASE = env.PUBLIC_BASE;                       // 本服务的公网地址，例如 https://域名/h5-ocr
const MAX_BYTES = 10 * 1024 * 1024;
const MAX_JOBS = 4;
const PER_MINUTE = Number(env.PER_MINUTE || 20);           // 每个 IP 每分钟
const PER_DAY = Number(env.PER_DAY || 500);                // 全部用户每天，防止识别额度被刷光
const RETRY_MS = Number(env.RETRY_MS || 1500);
if (!API_KEY || !PUBLIC_BASE) { console.error('缺少环境变量 OCR_API_KEY 或 PUBLIC_BASE'); process.exit(1); }
const ORIGIN = new URL(PUBLIC_BASE).origin;

const images = new Map();
const hits = new Map();
let jobs = 0, day = '', today = 0;
const sleep = ms => new Promise(r => setTimeout(r, ms));
setInterval(() => hits.clear(), 60_000).unref();

class Fail extends Error { constructor(status, code) { super(code); this.status = status; this.code = code; } }

function send(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}

function imageType(b) {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length > 8 && b.readUInt32BE(0) === 0x89504e47) return 'image/png';
  return '';
}

async function readBody(req) {
  if (Number(req.headers['content-length'] || 0) > MAX_BYTES) throw new Fail(413, 'IMAGE_TOO_LARGE');
  const parts = []; let size = 0;
  for await (const p of req) { size += p.length; if (size > MAX_BYTES) throw new Fail(413, 'IMAGE_TOO_LARGE'); parts.push(p); }
  return Buffer.concat(parts);
}

function limit(req) {
  const ip = String(req.headers['x-real-ip'] || req.socket.remoteAddress), n = (hits.get(ip) || 0) + 1;
  hits.set(ip, n);
  if (n > PER_MINUTE) throw new Fail(429, 'TOO_MANY_REQUESTS');
  const d = new Date().toISOString().slice(0, 10);
  if (d !== day) { day = d; today = 0; }
  if (today >= PER_DAY) throw new Fail(503, 'OCR_QUOTA_EXCEEDED');
}

async function callOcr(url) {
  for (let i = 0; ; i++) {
    let r, body;
    try {
      r = await fetch(OCR_API, {
        method: 'POST', signal: AbortSignal.timeout(110_000),
        headers: { 'content-type': 'application/json', 'x-app-id': APP_ID, 'x-api-key': API_KEY },
        body: JSON.stringify({ type: 'LAB_REPORT', url })
      });
      body = await r.json();
    } catch { throw new Fail(502, 'OCR_PROVIDER_ERROR'); }
    if (body.code === 'OCR_BUSY' && i < 2) { await sleep(RETRY_MS); continue; }
    return { status: r.status, body };
  }
}

/* 页面只需要检验项目和时间；姓名、年龄、诊断等患者信息不返回给浏览器 */
function trim(data) {
  const keep = ['rawName', 'rawResult', 'rawUnit', 'rawRange', 'matchStatus', 'code', 'name', 'comparator', 'value', 'textValue', 'unit', 'rangeLow', 'rangeHigh', 'flag', 'needsReview', 'reviewReasons'];
  return {
    reportName: data.report?.reportName ?? null, time: data.report?.time ?? null,
    items: (data.items || []).map(it => Object.fromEntries(keep.map(k => [k, it[k] ?? null])))
  };
}

async function recognize(req, res) {
  /* 只服务本站页面；真正防盗刷靠登录态，接入登录后在这里校验 */
  if (req.headers.origin !== ORIGIN) throw new Fail(403, 'FORBIDDEN');
  limit(req);
  if (jobs >= MAX_JOBS) throw new Fail(503, 'OCR_BUSY');
  jobs++;
  const id = randomBytes(24).toString('hex'), t0 = Date.now();
  try {
    const bytes = await readBody(req), type = imageType(bytes);
    if (!type) throw new Fail(400, 'INVALID_IMAGE');
    images.set(id, { bytes, type });
    today++;
    const { status, body } = await callOcr(`${PUBLIC_BASE}/img/${id}`);
    console.log(`code=${body.code} requestId=${body.requestId} kb=${Math.round(bytes.length / 1024)} ms=${Date.now() - t0}`);
    /* 身份或链接错误是服务端配置问题，不是用户能处理的 */
    const code = ['UNAUTHORIZED', 'INVALID_PARAM', 'IMAGE_DOWNLOAD_FAILED'].includes(body.code) ? 'INTERNAL_ERROR' : body.code;
    send(res, code === body.code ? status : 500, { code, requestId: body.requestId, data: body.data ? trim(body.data) : null });
  } finally { images.delete(id); jobs--; }
}

createServer((req, res) => {
  const path = req.url.split('?')[0];
  if (req.method === 'POST' && path === '/recognize') {
    recognize(req, res).catch(e => {
      if (!(e instanceof Fail)) console.error('error', e.name);
      if (!res.headersSent && !res.destroyed) send(res, e.status || 500, { code: e.code && e instanceof Fail ? e.code : 'INTERNAL_ERROR', data: null });
      if (!req.complete) req.destroy();
    });
    return;
  }
  if (req.method === 'GET' && path.startsWith('/img/')) {
    const img = images.get(path.slice(5));
    if (img) { res.writeHead(200, { 'content-type': img.type, 'content-length': img.bytes.length, 'cache-control': 'no-store' }); return res.end(img.bytes); }
  }
  if (path === '/health') return send(res, 200, { ok: true });
  send(res, 404, { code: 'NOT_FOUND', data: null });
}).listen(PORT, '127.0.0.1', () => console.log('ocr-relay on ' + PORT));
