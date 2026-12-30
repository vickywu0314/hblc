/* 检验报告 OCR 文本解析（纯函数，不依赖页面）。
   输入：识别出的文本行 + 页面 ID；输出：每个字段的结果、单位、参考范围判断、需要人工确认的原因。
   原则：拿不准的一律交给人工确认，不猜数值、不内置参考范围（正常/异常只按报告上印的参考范围或箭头判断）。 */
(function (root) {
  /* re = 指标名称；not = 名称前后出现这些字就不是该指标（例如百分比、平均体积） */
  var CELL_NOT = /百分|比率|比例|%|平均|分布|压积|比容|体积|幼稚|酯酶|管型/;
  var PAGES = {
    p39: { name: '血常规', href: 'blood-routine.html', fields: {
      '白细胞': { re: /白细胞(?:计数|总数|数)?|\bWBC\b/, not: CELL_NOT },
      '中性粒细胞': { re: /中性(?:粒)?细胞(?:绝对值|绝对数|计数|数)?|\bNEUT?#?|\bGRAN?#/, not: CELL_NOT },
      '淋巴细胞': { re: /淋巴细胞(?:绝对值|绝对数|计数|数)?|\bLYMP?H?#?/, not: CELL_NOT },
      '红细胞数': { re: /红细胞(?:计数|总数|数)?(?!比容|压积)|\bRBC\b/, not: CELL_NOT },
      '血红蛋白': { re: /血红蛋白(?:浓度|测定)?|\bHGB\b|\bHb\b/, not: /平均|糖化|分布/ },
      '血小板': { re: /血小板(?:计数|总数|数)?|\bPLT\b/, not: CELL_NOT },
      '红细胞比容': { re: /红细胞(?:比容|压积|比积)|\bHCT\b/ }
    } },
    p40: { name: '尿常规', href: 'urine-routine.html', fields: {
      '尿红细胞（定性）': { re: /尿?(?:隐血|潜血)|\bBLD\b/, text: true },
      '尿红细胞（定量）': { re: /尿?红细胞(?:计数|数|\(定量\))?|\bRBC\b/, not: /异常|畸形|形态|管型|高倍|HP/i },
      '异常形态红细胞': { re: /(?:异常形态|异形|畸形)红细胞(?:计数|数)?/, not: /百分|比例|%/ },
      '尿蛋白（定性）': { re: /尿?蛋白质?(?:\(?定性\)?)?|\bPRO\b/, not: /肌酐|定量|白蛋白|微量/, text: true },
      '尿蛋白（定量）': { re: /尿?(?:总)?蛋白质?\(?定量\)?/, not: /24|肌酐/ },
      '尿蛋白肌酐比': { re: /尿?(?:总)?蛋白质?[\/与:]?(?:尿)?肌酐(?:比值|比)?|\bU?PCR\b/, not: /白蛋白|微量/ }
    } },
    p41: { name: '24小时尿蛋白定量', href: 'urine-protein-24h.html', fields: {
      '24h尿蛋白定量': { re: /24\s*(?:h|小时)\s*尿?(?:总)?蛋白(?:定量)?|\b24hUT?P\b/i }
    } },
    p44: { name: '补体', href: 'complement.html', fields: {
      '补体C3': { re: /补体\s*C?3(?:\s*\(?C3\)?)?|\bC3c?\b/ },
      '补体C4': { re: /补体\s*C?4(?:\s*\(?C4\)?)?|\bC4\b/ }
    } },
    p45: { name: '炎症指标', href: 'inflammation.html', fields: {
      'ESR': { re: /(?:红细胞沉降率|血沉)|\bESR\b/ },
      'CRP': { re: /(?:超敏|高敏)?C[\s-]*反应蛋白|\b(?:hs-?)?CRP\b/ },
      'IgG': { re: /免疫球蛋白\s*G|\bIgG\b/i, not: /IgG\s*[1-4]\b|轻链/i },
      'IgA': { re: /免疫球蛋白\s*A|\bIgA\b/i },
      'IgM': { re: /免疫球蛋白\s*M|\bIgM\b/i }
    } },
    p46: { name: '血生化', href: 'biochemistry.html', fields: {
      'ALT': { re: /(?:丙氨酸(?:氨基)?转移酶|丙氨酸氨基转移酶|谷丙转氨酶)|\bALT\b/, not: /AST/ },
      'AST': { re: /(?:天门?冬氨酸(?:氨基)?转移酶|门冬氨酸氨基转移酶|谷草转氨酶)|\bAST\b/, not: /ALT|线粒体/ },
      'ALP': { re: /碱性磷酸酶|\bALP\b/ },
      'GGT': { re: /[γrYy]?-?谷氨酰(?:基)?转[移肽]酶|\bGGT\b/ },
      'ALB': { re: /白蛋白|\bALB\b/, not: /前白蛋白|尿|比|球蛋白|微量/ },
      '总胆红素': { re: /总胆红素|\bT-?BIL\b/i },
      '直接胆红素': { re: /直接胆红素|结合胆红素|\bD-?BIL\b/i, not: /间接|非结合/ },
      'Cr': { re: /肌酐|\bCREA?\b|\bCr\b/, not: /尿肌酐|清除|比/ },
      'BUN': { re: /尿素氮|\bBUN\b/ },
      'Urea': { re: /尿素(?!氮)|\bUREA\b/i, not: /氮/ },
      '总蛋白': { re: /总蛋白|\bTP\b/, not: /尿/ },
      '白球比': { re: /白球比(?:值|例)?|白蛋白\/球蛋白|\bA\/G\b/ },
      '前白蛋白': { re: /前白蛋白|前清蛋白|\bPA(?:LB)?\b/ },
      'UA': { re: /尿酸|\bUR?I?C?A\b/ },
      '钙': { re: /(?:血清|总)?钙|\bCa\b/, not: /离子|校正/ },
      '磷': { re: /(?:血清|无机)?磷(?!酸|脂)|\bP(?:HOS)?\b/, not: /磷酸/ },
      '总胆固醇': { re: /总胆固醇|\bT?CHOL?\b|\bTC\b/ },
      '甘油三酯': { re: /甘油三酯|三酰甘油|\bTG\b/ },
      'HDL-C': { re: /高密度脂蛋白(?:胆固醇)?|\bHDL(?:-?C)?\b/ },
      'LDL-C': { re: /低密度脂蛋白(?:胆固醇)?|\bLDL(?:-?C)?\b/, not: /极低|VLDL/ }
    } },
    p47: { name: '心肌酶', href: 'cardiac-enzyme.html', fields: {
      'LDH': { re: /乳酸脱氢酶|\bLDH?\b/, not: /同工/ },
      'CK-MB': { re: /肌酸激酶(?:-?MB)?同工酶(?:-?MB)?|肌酸激酶-?MB|\bCK-?MB\b/ },
      'CK': { re: /肌酸(?:磷酸)?激酶|\bCK\b/, not: /同工|MB/ }
    } },
    p48: { name: '凝血功能', href: 'coagulation.html', fields: {
      'D-Dimer': { re: /D-?\s*二聚体|\bD-?\s*Dimer\b|\bDDI?\b/i },
      'PTINR': { re: /国际标准化比(?:值|率)?|\b(?:PT-?)?INR\b/ },
      'APTT': { re: /活化部分凝血活酶(?:生成)?时间|\bAPTT\b/, not: /比率|比值/ },
      'PT': { re: /凝血酶原时间|\bPT\b/, not: /活动度|比率|比值|INR|标准化|%/ }
    } }
  };

  /* 含常见误读：μmol → hmol / pmol，g/L → 9/L（这些检验页本身没有 pmol/L 的项目） */
  var UNITS = [
    ['10^9/L', /[x*]?\s*10\s*[\^~*°'"`-]\s*9\s*\/\s*[L1l]|[x*]\s*109\s*\/\s*[Ll]|\b109\s*\/\s*[Ll]/i],
    ['10^12/L', /[x*]?\s*10\s*[\^~*°'"`-]\s*12\s*\/\s*[L1l]|[x*]\s*1012\s*\/\s*[Ll]|\b1012\s*\/\s*[Ll]/i],
    ['mg/24h', /\bmg\s*\/\s*24\s*(?:h|小时)/i], ['g/24h', /\bg\s*\/\s*24\s*(?:h|小时)/i],
    ['mg/L FEU', /\bmg\s*\/\s*L\s*\(?FEU\)?/i], ['ug/mL FEU', /[uμµ]g\s*\/\s*mL\s*\(?FEU\)?/i],
    ['mmol/L', /\bmmol\s*\/\s*L/i], ['umol/L', /(?:^|[^a-z])[uμµhp]mol\s*\/\s*L/i],
    ['mg/dL', /\bmg\s*\/\s*dL/i], ['g/dL', /\bg\s*\/\s*dL/i],
    ['mg/L', /\bmg\s*\/\s*L/i], ['ug/L', /[uμµ]g\s*\/\s*L/i],
    ['ng/mL', /\bng\s*\/\s*mL/i], ['ug/mL', /[uμµ]g\s*\/\s*mL/i],
    ['mg/g', /\bmg\s*\/\s*g/i], ['g/L', /(?:^|[^a-z])g\s*\/\s*L|(?:^|\s)[9aq]\s*\/\s*L/i],
    ['U/L', /\bI?U\s*\/\s*L/i], ['mm/h', /\bmm\s*\/\s*(?:1?h|小时)/i],
    ['个/uL', /(?:个|^|\s)\/\s*[uμµ]L/i], ['L/L', /\bL\s*\/\s*L/i],
    ['s', /(?:^|\s)(?:s|sec|秒)(?=\s|$)/i], ['%', /%/]
  ];

  function normalize(s) {
    return String(s).normalize('NFKC')
      .replace(/[×✕]/g, 'x').replace(/[〜～∼–—―−]{1,2}(?=\s*\d)/g, '-').replace(/~(?=\s*\d+(?:\.\d+)?(?!\s*\/))/g, '-')
      .replace(/([\u4e00-\u9fff])\s+(?=[\u4e00-\u9fff])/g, '$1')
      .replace(/(\d)\s*\.\s+(?=\d)|(\d)\s+\.(?=\d)/g, '$1$2.')
      .replace(/\s+/g, ' ').trim();
  }

  function unitKey(u) {
    return String(u || '').normalize('NFKC').replace(/[μµ]/g, 'u').replace(/\s+/g, '').toLowerCase();
  }

  /* 从「结果之后」的文字里取单位、参考范围、升降标记 */
  function readTail(tail) {
    var out = { unit: '', low: null, high: null, arrow: '' }, best = -1;
    UNITS.forEach(function (u) {
      var m = u[1].exec(tail);
      if (m && (best < 0 || m.index < best)) { best = m.index; out.unit = u[0]; }
    });
    var rest = tail;
    UNITS.forEach(function (u) { rest = rest.replace(u[1], ' '); });
    var r = /(\d+(?:\.\d+)?)\s*-{1,2}\s*(\d+(?:\.\d+)?)/.exec(rest);
    if (r && Number(r[1]) < Number(r[2])) { out.low = Number(r[1]); out.high = Number(r[2]); }
    else {
      var h = /[<≤]=?\s*(\d+(?:\.\d+)?)/.exec(rest);
      if (h) out.high = Number(h[1]);
    }
    if (/[↑↓]/.test(tail) || /^\s*[HL](?=\s|$)/.test(tail)) out.arrow = '异常';
    return out;
  }

  function judge(value, row) {
    if (row.low !== null || row.high !== null) {
      var v = Number(value);
      if (value === '' || isNaN(v)) return '';
      return (row.low !== null && v < row.low) || (row.high !== null && v > row.high) ? '异常' : '正常';
    }
    return row.arrow || '';
  }

  /* 一段文字（指标名之后）→ 结果 */
  function readValue(seg, isText, percent) {
    /* 单位就是 % 的字段（红细胞比容）：41.2% 连写也算独立的数字 */
    if (percent) seg = seg.replace(/(\d)%/g, '$1 %');
    if (isText) {
      var q = /(弱阳性|阴性|阳性|[1-4]\s*\+|\+{1,4}|±|\+-)/.exec(seg);
      if (!q) return null;
      return { value: q[1].replace(/\s/g, ''), low: null, high: null, arrow: '', unit: '', prefix: '', nameTail: seg.slice(0, q.index) };
    }
    /* 结果必须是独立的数字；和字母粘在一起的（LYM% 误读成 LYM9%）不算 */
    var m = /(^|[^A-Za-z0-9.<>≤≥])([<>≤≥]?)\s*(\d+(?:\.\d+)?)(?![A-Za-z0-9.%])/.exec(seg);
    if (!m) return null;
    var tail = seg.slice(m.index + m[0].length);
    /* 第一个数字其实是参考范围的下限：结果没有识别出来 */
    if (/^\s*-{1,2}\s*\d/.test(tail)) return null;
    var t = readTail(tail);
    t.value = m[3]; t.prefix = m[2]; t.nameTail = seg.slice(0, m.index);
    return t;
  }

  function findHits(text, fields) {
    var hits = [];
    Object.keys(fields).forEach(function (label) {
      var f = fields[label], re = new RegExp(f.re.source, f.re.flags.replace('g', '') + 'g'), m;
      while ((m = re.exec(text))) {
        if (!m[0]) { re.lastIndex++; continue; }
        hits.push({ label: label, f: f, start: m.index, end: m.index + m[0].length });
      }
    });
    hits.sort(function (a, b) { return a.start - b.start || b.end - a.end; });
    /* 名称互相包含时取更长的（肌酸激酶同工酶 > 肌酸激酶） */
    return hits.filter(function (h, i) {
      return !hits.some(function (o, j) { return j !== i && o.start <= h.start && o.end >= h.end && (o.end - o.start > h.end - h.start || j < i); });
    });
  }

  /* lines: [{ text, words: [{ text, confidence }] }] */
  function parse(lines, pid, units) {
    var page = PAGES[pid], found = {}, extras = [];
    lines.forEach(function (line) {
      var text = normalize(line.text), used = false;
      var hits = findHits(text, page.fields);
      hits.forEach(function (h, i) {
        var next = null;
        for (var j = i + 1; j < hits.length; j++) if (hits[j].label !== h.label) { next = hits[j]; break; }
        var seg = text.slice(h.end, next ? next.start : text.length);
        var got = readValue(seg, h.f.text, !!units && units[h.label] === '%');
        var before = text.slice(Math.max(0, h.start - 6), h.start).split(' ').pop();
        var around = before + text.slice(h.start, h.end) + (got ? got.nameTail : seg.slice(0, 10));
        if (h.f.not && h.f.not.test(around)) return;
        used = true;
        if (!got) return;
        got.issues = [];
        var word = (line.words || []).filter(function (w) { return normalize(w.text).indexOf(got.value) > -1; })[0];
        if (word && word.confidence < 60) got.issues.push('识别不清晰');
        if (got.prefix) got.issues.push('结果带有 ' + got.prefix + ' 符号');
        var want = units ? units[h.label] : '';
        if (got.unit && unitKey(got.unit) !== unitKey(want)) got.issues.push(want ? '单位与表单（' + want + '）不一致' : '表单未规定单位');
        /* 单位没认出来：仍按该字段填，但提示核对，避免 mmol 和 umol 之类混填 */
        got.unitUnread = !got.unit && !!want;
        got.status = judge(got.value, got);
        /* 同一指标出现多次：保留先出现的，除非它有疑点而后面的没有 */
        var had = found[h.label];
        if (!had || (had.issues.length && !got.issues.length)) found[h.label] = got;
      });
      if (used) return;
      /* 报告上有、本页没有对应字段的项目 */
      var e = /^[^\u4e00-\u9fffA-Za-z]*(.*?[\u4e00-\u9fffA-Za-z)%#])\s+([<>]?\s*\d+(?:\.\d+)?)(?=\s|$|[↑↓])(.*)$/.exec(text);
      if (!e) return;
      var t = readTail(e[3]);
      if (!t.unit && t.low === null) return;
      t.name = e[1].trim().slice(0, 24); t.value = e[2].replace(/[<>\s]/g, ''); t.status = judge(t.value, t); t.issues = ['本页没有对应字段'];
      extras.push(t);
    });
    return { found: found, extras: extras, date: findDate(lines) };
  }

  function findDate(lines) {
    var picks = [];
    lines.forEach(function (line) {
      var text = normalize(line.text), re = /(20\d\d)\s*[-\/.年]\s*(\d{1,2})\s*[-\/.月]\s*(\d{1,2})/g, m;
      while ((m = re.exec(text))) {
        var y = +m[1], mo = +m[2], d = +m[3], dt = new Date(y, mo - 1, d);
        if (dt.getMonth() !== mo - 1 || dt > new Date()) continue;
        var ahead = text.slice(Math.max(0, m.index - 10), m.index);
        if (/出生/.test(ahead)) continue;
        var rank = /采[样集]/.test(ahead) ? 0 : /检[验查测]/.test(ahead) ? 1 : /送检|接收/.test(ahead) ? 2 : /报告/.test(ahead) ? 3 : 4;
        picks.push({ rank: rank, date: y + '-' + ('0' + mo).slice(-2) + '-' + ('0' + d).slice(-2) });
      }
    });
    picks.sort(function (a, b) { return a.rank - b.rank; });
    return picks.length ? picks[0].date : '';
  }

  /* 这张报告更像哪一页：返回识别到最多指标的页面 */
  function guessPage(lines) {
    var best = null;
    Object.keys(PAGES).forEach(function (pid) {
      var n = Object.keys(parse(lines, pid).found).length;
      if (n && (!best || n > best.count)) best = { pid: pid, count: n, name: PAGES[pid].name, href: PAGES[pid].href };
    });
    return best;
  }

  var api = { PAGES: PAGES, parse: parse, judge: judge, guessPage: guessPage, normalize: normalize };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.OcrParse = api;
})(typeof window !== 'undefined' ? window : globalThis);
