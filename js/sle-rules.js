/* 原型 V2.5 批注里的规则：量表计分、检验参考范围、必填项。只有数据和纯函数，不操作页面。
   客户或医学人员调整规则时改这里。name 为控件 name（见 sle-fields.js）。 */
window.SLE_RULES = (function () {
  /* ---------- 量表计分：返回 { value } 或 { tip: 还不能计算的原因 } ---------- */
  function names(pid, from, to) {
    var out = [];
    for (var i = from; i <= to; i++) out.push(pid + '_f' + (i < 10 ? '00' : '0') + i);
    return out;
  }
  function missing(v, list) {
    var n = list.filter(function (k) { return v[k] === undefined || v[k] === ''; }).length;
    return n ? { tip: '还有 ' + n + ' 项未填，填完后自动计算。' } : null;
  }

  /* SLEDAI-2K：原型只有「总分」没有写分值，这里用 SLEDAI-2K 量表公开的标准分值。
     原型没有「心包炎」（标准量表为 2 分），所以没有计入。 */
  var SLEDAI = [
    [8, [2, 3, 4, 5, 6, 7, 8, 9]],          /* 癫痫、精神病、器质性脑病、颅神经、视觉、头痛、脑血管意外、血管炎 */
    [4, [10, 11, 12, 13, 14, 20]],          /* 关节炎、肌炎、血尿、尿蛋白、脓尿、管型尿 */
    [2, [15, 16, 17, 18, 19, 21]],          /* 脱发、皮疹、粘膜溃疡、胸膜炎、低补体、抗ds-DNA */
    [1, [22, 23, 24]]                       /* 发热、血小板降低、白细胞减少 */
  ];
  function sledai(v) {
    var lack = missing(v, names('p11', 2, 24));
    if (lack) return lack;
    var sum = 0;
    SLEDAI.forEach(function (g) {
      g[1].forEach(function (n) { if (v[names('p11', n, n)[0]] === '有') sum += g[0]; });
    });
    return { value: String(sum) };
  }

  /* SLE-DAS：公式照抄原型 P12 批注。页面与公式对不上的三处按下面处理：
     「关节炎」页面没有单独一题，肿胀关节数 ≥1 记 1；第 2、3 题都是皮肤黏膜血管炎，任一为「是」记 1；
     第 6、10 题都是脱发，任一为「是」记 1。 */
  function sleDas(v) {
    var lack = missing(v, names('p12', 1, 19));
    if (lack) return lack;
    var q = function (n) { return v[names('p12', n, n)[0]]; };
    var yes = function () { return Array.prototype.some.call(arguments, function (n) { return q(n) === '是'; }) ? 1 : 0; };
    var sjc = Number(q(1)), protein = Number(q(11)), plt = Number(q(12)), wbc = Number(q(13));
    if (!(sjc >= 0 && sjc <= 28) || sjc % 1) return { tip: '肿胀关节数量应为 0–28 的整数。' };
    if (!(protein >= 0) || !(plt > 0) || !(wbc > 0)) return { tip: '请检查尿蛋白、血小板、白细胞的数值。' };
    var s = 0.366 + 3.132 * (sjc > 0 ? 1 : 0) + 0.454 * sjc + 4.408 * yes(2, 3) + 3.138 * yes(4) + 3.887 * yes(5) +
      0.973 * yes(6, 10) + 2.769 * yes(7) + 0.754 * yes(8) + 0.956 * yes(9) +
      18 * yes(14) + 18 * yes(15) + 18 * yes(16) + 9 * yes(17) + 6 * yes(18) + 9 * yes(19);
    if (protein > 500) s += -17.584 + 3.811 * Math.log(protein);
    if (plt < 100) s += 26.105 - 5.577 * Math.log(plt);
    if (wbc < 3) s += 6.118 - 5.058 * Math.log(wbc);
    return { value: s.toFixed(2) };
  }

  /* SDI：每项 1 分；原型注明「多于 1 次/处计 2 分」的，勾选其下的「多于…」再加 1 分。
     终末期肾脏病按 SDI 标准量表计 3 分，且不再与同组另两项相加（原型没有写分值）。 */
  var ESRD = '终末期肾脏病';
  function sdi(v) {
    var list = names('p15', 3, 12), sum = 0;
    list.forEach(function (k) {
      var picked = v[k] || [];
      sum += k === 'p15_f007' && picked.indexOf(ESRD) > -1 ? 3 : picked.length;
    });
    return sum || v.p15_f001 ? { value: String(sum) } : { tip: '填写评估日期后计算；没有损伤时总分为 0。' };
  }

  /* 键 = 接口子对象名；page = 所在页面。结果随模块提交为 totalScore */
  var SCORES = {
    sledai2k: { page: 'p11', calc: sledai },
    sleDas: { page: 'p12', calc: sleDas },
    sdi: { page: 'p15', calc: sdi }
  };

  /* ---------- 检验参考范围（原型批注「检验正常范围值」） ----------
     [下限, 上限, 选项]：f = 该数值是女性范围，男性不自动判断；lt = 上限不含本数。
     前白蛋白原型为 0.2–0.4 g/L，页面单位是 mg/L，已换算。 */
  var RANGES = {
    p39_f003: [3.5, 9.5], p39_f005: [1.8, 6.3], p39_f007: [1.1, 3.2], p39_f009: [3.8, 5.1, 'f'], p39_f011: [115, 150, 'f'], p39_f013: [125, 350], p39_f015: [35, 45, 'f'],
    p40_f005: [0, 5], p40_f011: [0, 0.14],
    p41_f003: [0, 150],
    p44_f003: [0.9, 1.8], p44_f005: [0.1, 0.4],
    p45_f003: [0, 20, 'f'], p45_f005: [0, 10], p45_f007: [7, 16], p45_f009: [0.7, 4], p45_f011: [0.4, 2.3],
    p46_f003: [7, 40, 'f'], p46_f005: [13, 35, 'f'], p46_f007: [35, 135, 'f'], p46_f009: [7, 45, 'f'], p46_f011: [40, 55], p46_f013: [5, 21], p46_f015: [0, 3.4],
    p46_f017: [45, 84, 'f'], p46_f019: [2.9, 7.5], p46_f021: [2.9, 8.2], p46_f023: [65, 85], p46_f025: [1.1, 2.5], p46_f027: [200, 400], p46_f029: [154, 357, 'f'],
    p46_f031: [2.25, 2.75], p46_f033: [0.81, 1.45], p46_f035: [0, 5.2, 'lt'], p46_f037: [0.56, 1.7], p46_f039: [1.04, 1.55], p46_f041: [0, 3.3, 'lt'],
    p47_f003: [0, 247, 'lt'], p47_f005: [0, 145, 'f'], p47_f007: [0, 25],
    p48_f003: [0, 0.55], p48_f005: [10, 14], p48_f007: [23.3, 32.5], p48_f009: [0.8, 1.5]
  };

  function rangeText(name) {
    var r = RANGES[name];
    if (!r) return '';
    return r[2] === 'lt' ? '＜' + r[1] : r[0] === 0 && name === 'p41_f003' ? '≤' + r[1] : r[0] + '–' + r[1];
  }
  function bySex(name) { return !!RANGES[name] && RANGES[name][2] === 'f'; }

  /* 正常 / 异常；不能判断时返回 '' */
  function judge(name, text, gender) {
    var r = RANGES[name], n = Number(text);
    if (!r || String(text).trim() === '' || isNaN(n) || (r[2] === 'f' && gender !== '女')) return '';
    return n >= r[0] && (r[2] === 'lt' ? n < r[1] : n <= r[1]) ? '正常' : '异常';
  }

  /* ---------- 必填 ----------
     each：逐项必填；any：每组至少填一项；when：满足条件时才必填 [条件控件, 值, [必填项]]；
     all：页面上显示出来的题都必填；record：每条记录的必填项（后缀）。检验项目标「未查」算已填。 */
  var REQUIRED = {
    p07: { each: ['f002', 'f004', 'f006', 'f008', 'f011', 'f014', 'f017', 'f020'] },
    p08: { all: true },
    p09: { each: ['f002', 'f007'], when: [['f002', '有', ['f003', 'f004', 'f005']], ['f007', '有', ['f009']]] },
    p26: { each: ['f002', 'f003', 'f004', 'f005', 'f006'], any: [['脉象', ['f009', 'f010', 'f011', 'f012', 'f013', 'f014']]] },
    p37: { record: ['f002', 'f005'] },
    p38: { record: ['f002', 'f005'] },
    p39: { each: ['f003', 'f005', 'f007', 'f009', 'f011'] },
    p40: { any: [['尿红细胞（定性或定量）', ['f003', 'f005']], ['尿蛋白（定性或定量）', ['f009', 'f011']]] },
    p41: { each: ['f003'] },
    p44: { each: ['f003', 'f005'] },
    p46: { each: ['f003', 'f005', 'f007', 'f009', 'f011', 'f013', 'f015', 'f017', 'f019', 'f021', 'f023', 'f029', 'f035', 'f037', 'f039', 'f041'] }
  };
  for (var i = 28; i <= 36; i++) REQUIRED['p' + i] = { each: ['f002'] };

  return { SCORES: SCORES, rangeText: rangeText, bySex: bySex, judge: judge, REQUIRED: REQUIRED };
})();
