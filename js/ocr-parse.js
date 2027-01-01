/* OCR 接口结果 → 表单字段（纯函数，不依赖页面）。接口说明：github vickywu0314/ocr 的 docs/API.md。
   规则：只有 matchStatus=MATCHED、needsReview=false 且单位与表单一致的项目自动匹配；
   其余给出建议字段和原因，由用户确认后才填。正常/异常只按报告上的参考范围或标志，不内置参考范围。 */
(function (root) {
  /* re = 接口字典没有收录时按报告上的名称找字段；not = 名称里出现这些字就不是该指标 */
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

  /* 接口的标准编码 → 字段 */
  var CODES = {
    p39: { BLD_WBC: '白细胞', BLD_NEUT_ABS: '中性粒细胞', BLD_LYMPH_ABS: '淋巴细胞', BLD_RBC: '红细胞数', BLD_HGB: '血红蛋白', BLD_PLT: '血小板', BLD_HCT: '红细胞比容' },
    p40: { URN_RBC: '尿红细胞（定量）' },
    p41: {},
    p44: {},
    p45: { BLD_ESR: 'ESR', BLD_CRP: 'CRP', BLD_HSCRP: 'CRP', BLD_IGG: 'IgG', BLD_IGA: 'IgA', BLD_IGM: 'IgM' },
    p46: { BLD_ALT: 'ALT', BLD_AST: 'AST', BLD_ALP: 'ALP', BLD_GGT: 'GGT', BLD_ALB: 'ALB', BLD_TBIL: '总胆红素', BLD_DBIL: '直接胆红素', BLD_CREA: 'Cr', BLD_UREA: 'Urea', BLD_TP: '总蛋白', BLD_AG_RATIO: '白球比', BLD_UA: 'UA', BLD_CA: '钙', BLD_P: '磷', BLD_TC: '总胆固醇', BLD_TG: '甘油三酯', BLD_HDLC: 'HDL-C', BLD_LDLC: 'LDL-C' },
    p47: { BLD_LDH: 'LDH', BLD_CK: 'CK', BLD_CKMB_ACT: 'CK-MB', BLD_CKMB_MASS: 'CK-MB' },
    p48: { BLD_DDIMER: 'D-Dimer' }
  };
  /* 与表单项目相近但不完全相同，必须人工确认 */
  var NEAR = { BLD_HSCRP: '报告上是超敏C反应蛋白', BLD_CKMB_MASS: '报告上是质量法 CK-MB' };

  var REASONS = {
    UNMATCHED: '识别服务没有收录这个项目', AMBIGUOUS: '可能对应多个项目', NAME_UNKNOWN: '项目名称不确定', CODE_CONFUSABLE: '项目代号可能认错',
    LOW_CONFIDENCE: '识别不清晰', RESULT_EMPTY: '没有识别到结果', RESULT_UNPARSED: '结果没有识别清楚',
    UNIT_MISSING: '单位没有识别出来', UNIT_UNKNOWN: '单位不认识', UNIT_DIFFERENT: '不是常用单位', UNIT_CONFLICT: '报告上两处单位不一致',
    SPECIMEN_UNKNOWN: '分不清是血还是尿标本', FLAG_MISMATCH: '报告的高低标志与参考范围不一致', DUPLICATE_ITEM: '报告上出现了多次'
  };

  function normalize(s) { return String(s == null ? '' : s).normalize('NFKC').replace(/\s+/g, ' ').trim(); }

  function unitKey(u) { return normalize(u).replace(/[μµ]/g, 'u').replace(/\s+/g, '').replace(/^[个x*](?=[\/1])/i, '').toLowerCase().replace(/^(?:秒|sec)$/, 's').replace(/^mm\/1h$/, 'mm/h'); }

  function judge(value, row) {
    if (row.low === null && row.high === null) return '';
    var v = Number(value);
    if (value === '' || isNaN(v)) return '';
    return (row.low !== null && v < row.low) || (row.high !== null && v > row.high) ? '异常' : '正常';
  }

  /* 按名称找字段，多个命中取匹配文字最长的（肌酸激酶同工酶 > 肌酸激酶） */
  function labelByName(name, pid) {
    var fields = PAGES[pid].fields, best = '', size = 0;
    Object.keys(fields).forEach(function (label) {
      var f = fields[label], m = f.re.exec(name);
      if (m && m[0].length > size && !(f.not && f.not.test(name))) { best = label; size = m[0].length; }
    });
    return best;
  }

  function labelOf(item, pid) {
    var name = normalize(item.rawName);
    if (!item.code) return labelByName(name, pid);
    /* 接口把尿素和尿素氮合成一个编码，表单是两个字段，按报告上的写法分 */
    if (item.code === 'BLD_UREA' && pid === 'p46') return /尿素氮/.test(name) || (/BUN/i.test(name) && !/尿素/.test(name)) ? 'BUN' : 'Urea';
    return CODES[pid][item.code] || '';
  }

  function toRow(item, label, pid, units) {
    var f = PAGES[pid].fields[label], isText = !!(f && f.text), want = (units && units[label]) || '';
    var raw = normalize(item.rawResult), has = item.value !== null && item.value !== undefined;
    var row = {
      name: normalize(item.rawName) || normalize(item.name) || '未命名项目', unit: item.unit || item.rawUnit || '', rawRange: normalize(item.rawRange),
      value: has && !isText ? String(item.value) : label && !isText ? '' : normalize(item.textValue) || raw,
      low: item.rangeLow == null ? null : Number(item.rangeLow), high: item.rangeHigh == null ? null : Number(item.rangeHigh), issues: [], note: ''
    };
    row.status = item.flag ? (item.flag === 'NORMAL' ? '正常' : '异常') : item.comparator ? '' : judge(row.value, row);
    var reasons = (item.reviewReasons || []).slice();
    if (label) {
      var differs = row.unit && unitKey(row.unit) !== unitKey(want);
      if (differs) row.issues.push(want ? '单位与表单（' + want + '）不一致' : '表单没有规定单位');
      /* 单位已经和表单比过，不再重复提示 */
      if (row.unit) reasons = reasons.filter(function (r) { return r !== 'UNIT_DIFFERENT' && r !== 'UNIT_UNKNOWN'; });
      else if (!row.unit && want && reasons.indexOf('UNIT_MISSING') < 0) reasons.push('UNIT_MISSING');
      if (NEAR[item.code]) row.issues.push(NEAR[item.code]);
    }
    if (item.comparator) row.issues.push('结果带有 ' + item.comparator + ' 符号');
    reasons.forEach(function (r) { row.issues.push(REASONS[r] || '需要人工核对'); });
    if (item.needsReview && !row.issues.length) row.issues.push('需要人工核对');
    if (item.matchStatus !== 'MATCHED' && reasons.indexOf(item.matchStatus) < 0) row.issues.push(REASONS[item.matchStatus] || '需要人工核对');
    /* 换算过单位或结果没解析出来时，给出报告原文方便对照 */
    if ((has && !isText && raw && Number(raw.replace(/[<>≤≥↑↓HL\s]/g, '')) !== Number(item.value)) || (!row.value && raw)) row.note = '报告原文：' + raw + (item.rawUnit ? ' ' + item.rawUnit : '');
    return row;
  }

  /* data：接口返回的 { time, items }；units：{ 字段: 表单单位 } */
  function fromApi(data, pid, units) {
    var found = {}, extras = [];
    (data.items || []).forEach(function (item) {
      var label = labelOf(item, pid), row = toRow(item, label, pid, units);
      if (!label) { if (row.value) { row.issues = ['本页没有对应字段']; extras.push(row); } return; }
      var had = found[label];
      if (!had) { found[label] = row; return; }
      /* 两行对应同一个字段：留没有疑点的，另一行放到其他项目里 */
      var better = had.issues.length && !row.issues.length, other = better ? had : row;
      if (better) found[label] = row;
      if (other.value) extras.push(other);
    });
    return { found: found, extras: extras, date: dateOf(data.time) };
  }

  function dateOf(time) {
    var m = /(20\d\d)\D?(\d{1,2})\D?(\d{1,2})/.exec(normalize(time));
    if (!m) return '';
    var d = new Date(+m[1], m[2] - 1, +m[3]);
    if (d.getMonth() !== m[2] - 1 || d > new Date()) return '';
    return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
  }

  /* 这张报告更像哪一页：对应字段最多的页面 */
  function guessPage(data) {
    var best = null;
    Object.keys(PAGES).forEach(function (pid) {
      var n = Object.keys(fromApi(data, pid).found).length;
      if (n && (!best || n > best.count)) best = { pid: pid, count: n, name: PAGES[pid].name, href: PAGES[pid].href };
    });
    return best;
  }

  var api = { PAGES: PAGES, CODES: CODES, fromApi: fromApi, judge: judge, guessPage: guessPage };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.OcrParse = api;
})(typeof window !== 'undefined' ? window : globalThis);
