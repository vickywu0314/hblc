/* 查看随诊病例：按模块列出当前记录已录入的内容，题目和顺序取自 sle-fields.js。
   「导出病历」与纤维肌痛 H5 一致：前端生成 PDF，见 case-export.js。 */
(function () {
  var visit = SLE.visit();
  if (!visit) return;
  var data;
  var JUDGE = { 1: '正常', 2: '异常无临床意义', 3: '异常有临床意义', 4: '未查' };

  document.getElementById('cvName').textContent = visit.name;
  document.getElementById('cvMeta').textContent = [visit.researchNo, visit.baseline ? '基线访问' : '随诊', visit.visitDate].filter(Boolean).join(' · ');

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  /* 一页（或一条记录）的内容 → [{ h } | { label, value, image }] */
  function rowsOf(pid, page, suffix) {
    var out = [], closed = false, last = null;
    SLE_FIELDS[pid].f.forEach(function (row) {
      if (row.length === 1) { out.push({ h: row[0] }); closed = false; last = null; return; }
      var name = pid + '_' + row[0] + (suffix || '');
      var v = (page.hidden || []).indexOf(name) > -1 ? '' : page.values[name];
      if (Array.isArray(v)) v = v.join('、');
      if (!v || closed) { last = null; return; }
      /* 系统受累总开关选「无」：本组各项都是「无」，不再逐条列出 */
      if (/Involved$/.test(row[1]) && v === '无') closed = true;
      if (/ImageUrl$/.test(row[1])) { out.push({ label: row[2].replace('上传', ''), value: v, image: true }); return; }
      if (pid === 'p43' && JUDGE[v] && /Result$/.test(row[1])) v = JUDGE[v];
      if (row[3]) v += ' ' + row[3];
      /* 检验项目：判定在前、数值在后，合成一行 */
      if (last && last.label === row[2] && last.key === row[1] + 'Result') { last.value = v + '（' + last.value + '）'; last = null; return; }
      last = { label: row[2], value: v, key: row[1] };
      out.push(last);
      if (row[1] === 'weight') {
        var h = parseFloat(page.values.p05_f023), w = parseFloat(v);
        if (h > 0 && w > 0) out.push({ label: 'BMI', value: (w / Math.pow(h / 100, 2)).toFixed(1) });
      }
    });
    var score = SLE_RULES.SCORES[SLE_FIELDS[pid].box];
    if (score && score.page === pid) {
      var total = score.calc(page.values).value;
      if (total !== undefined) out.push({ label: '总分', value: total });
    }
    return out.filter(function (r, i) { return !r.h || (out[i + 1] && !out[i + 1].h); });
  }

  function pageRows(pid) {
    var page = data.pages[pid];
    if (!page) return [];
    if (page.notChecked) return [{ label: '本页检查', value: '未查' }];
    if (!SLE_FIELDS[pid].list) return rowsOf(pid, page);
    var out = [];
    (page.recordIds || []).forEach(function (id) {
      var rows = rowsOf(pid, page, '__' + id);
      if (rows.length) out = out.concat({ h: '记录 ' + (out.filter(function (r) { return r.h; }).length + 1) }, rows);
    });
    return out;
  }

  /* 把一条病例渲染到 target，返回有内容的模块数；查看页和导出病历共用 */
  function render(source, target) {
    var shown = 0;
    data = source;
    SLE.MODULES.forEach(function (m) {
      /* 随访里的基本信息是从上一次带入的，不在随访病历里重复列出 */
      if (m.key === 'jbxx' && !source.visit.baseline) return;
      var sec = el('section', 'card cv-sec'), lastTitle = m.name, any = false;
      sec.appendChild(el('h2', '', m.name));
      m.pages.forEach(function (pid) {
        var rows = pageRows(pid), title = SLE_FIELDS[pid].title;
        if (!rows.length) return;
        if (pid === 'p05' && rows[0].h) rows.splice(1, 0, { label: '姓名', value: source.visit.name }, { label: '身份证号', value: source.visit.idCard || '—' });
        any = true;
        if (title !== lastTitle) sec.appendChild(el('div', 'cv-sub', title));
        lastTitle = title;
        rows.forEach(function (row) {
          if (row.h) { sec.appendChild(el('div', 'cv-sub', row.h)); return; }
          var line = el('div', 'cv-row');
          line.appendChild(el('span', 'k', row.label));
          var v = line.appendChild(el('span', 'v', row.image ? undefined : row.value));
          if (row.image) { var img = v.appendChild(el('img')); img.src = row.value; img.alt = row.label; }
          sec.appendChild(line);
        });
      });
      if (any) { target.appendChild(sec); shown++; }
    });
    return shown;
  }
  window.SleCaseView = { render: render };

  document.getElementById('cvEmpty').hidden = render(SLE.loadCase(), document.getElementById('cvBody')) > 0;
  /* 生成 PDF → 保存 → 全屏预览，见 case-export.js */
  document.getElementById('exportBtn').addEventListener('click', function () { SleCaseExport.run(this); });
})();
