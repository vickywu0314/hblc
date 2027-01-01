/* 各模块表单页的公共行为：回填、条件显示、未查、多条记录、进度、保存与跳转。
   页面约定：
   - <body data-page="p05">            原型页面 ID，作为存储键
   - [data-label]                      一道题（进度与病例汇总以它为单位）
   - [data-h]                          分组标题（病例汇总里作为小标题）
   - [data-show-when="字段名=值1|值2"]  满足条件才显示；[data-hide-when] 相反
   - [data-gate]                       系统受累总开关：选「无」时本组各项一并记为「无」并收起
   - #notChecked                       「未查」开关，勾选后本页其余项目置灰
   - [data-skip]                       单项「未查」（在标题右侧）：选中后该项其余内容置灰且不保存，再点一次取消；
                                       该项已填数值/文字（或勾选多选项）时按钮自动隐藏
   - #recordTpl / #records / #addRecord 多条记录（模板里的 __IDX__ 会替换为序号）
   - #saveBtn[data-next]               保存后跳转的地址 */
(function () {
  var form = document.getElementById('pageForm');
  if (!form || !window.SLE) return;

  var pid = document.body.dataset.page;
  var saveBtn = document.getElementById('saveBtn');
  var notChecked = document.getElementById('notChecked');
  var records = document.getElementById('records');
  var recordTpl = document.getElementById('recordTpl');
  var stored = SLE.loadPage(pid) || { values: {}, recordIds: [], saved: false };
  var recordSeq = 0;

  /* ---------- 多条记录 ---------- */
  function addRecord(id) {
    recordSeq = Math.max(recordSeq, id || 0);
    var idx = id || ++recordSeq;
    var holder = document.createElement('div');
    holder.innerHTML = recordTpl.innerHTML.replace(/__IDX__/g, idx);
    var node = holder.firstElementChild;
    node.dataset.recordId = idx;
    records.appendChild(node);
    renumberRecords();
    return node;
  }

  function renumberRecords() {
    var list = records.querySelectorAll('[data-record]');
    list.forEach(function (node, i) {
      var no = node.querySelector('[data-record-no]');
      if (no) no.textContent = i + 1;
      var del = node.querySelector('[data-record-del]');
      if (del) del.hidden = list.length === 1;
    });
  }

  if (records && recordTpl) {
    var ids = stored.recordIds && stored.recordIds.length ? stored.recordIds : [1];
    ids.forEach(function (id) { addRecord(id); });
    document.getElementById('addRecord').addEventListener('click', function () {
      addRecord();
      refresh();
      persist(false);
    });
    records.addEventListener('click', function (e) {
      var del = e.target.closest('[data-record-del]');
      if (!del) return;
      del.closest('[data-record]').remove();
      renumberRecords();
      refresh();
      persist(false);
    });
  }

  /* ---------- 取值 / 回填 ---------- */
  function namedInputs(root) {
    return Array.prototype.filter.call((root || form).querySelectorAll('input[name],textarea[name],select[name]'), function (el) {
      return el.type !== 'file';
    });
  }

  function collectValues() {
    var values = {};
    namedInputs().forEach(function (el) {
      if (el.closest('.is-skipped') && !el.hasAttribute('data-skip')) return;
      if (el.type === 'radio') {
        if (el.checked) values[el.name] = el.value;
      } else if (el.type === 'checkbox') {
        if (!values[el.name]) values[el.name] = [];
        if (el.checked) values[el.name].push(el.value);
      } else if (el.type === 'range') {
        if (!el.classList.contains('untouched')) values[el.name] = el.value;
      } else if (el.value !== '') {
        values[el.name] = el.value;
      }
    });
    return values;
  }

  function restoreValues(values) {
    namedInputs().forEach(function (el) {
      var v = values[el.name];
      if (v === undefined) return;
      if (el.type === 'month') v = String(v).slice(0, 7); /* 旧数据可能带日 */
      if (el.type === 'radio') el.checked = el.value === v;
      else if (el.type === 'checkbox') el.checked = Array.isArray(v) ? v.indexOf(el.value) > -1 : v === el.value;
      else {
        el.value = v;
        if (el.type === 'range') el.classList.remove('untouched');
      }
    });
  }

  function valueOf(name) {
    var out = [];
    form.querySelectorAll('[name="' + name + '"]').forEach(function (el) {
      if (el.type === 'radio' || el.type === 'checkbox') { if (el.checked) out.push(el.value); }
      else if (el.value !== '') out.push(el.value);
    });
    return out;
  }

  /* ---------- 条件显示 + 未查 ---------- */
  function matches(rule) {
    var eq = rule.indexOf('=');
    var wanted = rule.slice(eq + 1).split('|');
    return valueOf(rule.slice(0, eq)).some(function (v) { return wanted.indexOf(v) > -1; });
  }

  /* 单项「未查」管的范围：检验项目、单道题或整个分组 */
  function skipBox(el) { return el.closest('.item,.question,.form-section'); }

  function updateSkips() {
    form.querySelectorAll('[data-skip]').forEach(function (el) {
      var box = skipBox(el), badge = el.closest('.badge-toggle');
      var filled = Array.prototype.some.call(box.querySelectorAll('input,textarea'), function (i) {
        if (i.type === 'radio') return false;
        return i.type === 'checkbox' ? i.checked : i.value.trim() !== '';
      });
      el.wasOn = el.checked;
      badge.classList.toggle('is-checked', el.checked);
      badge.classList.toggle('is-filled', filled && !el.checked);
      box.classList.toggle('is-skipped', el.checked);
    });
  }

  function refresh() {
    updateSkips();
    form.querySelectorAll('[data-show-when],[data-hide-when]').forEach(function (el) {
      el.hidden = el.dataset.showWhen ? !matches(el.dataset.showWhen) : matches(el.dataset.hideWhen);
    });
    var skipAll = !!(notChecked && notChecked.checked);
    if (notChecked) {
      notChecked.closest('.badge-toggle').classList.toggle('is-checked', skipAll);
      var tip = document.getElementById('notCheckedTip');
      if (tip) tip.hidden = !skipAll;
    }
    form.querySelectorAll('input,textarea,select').forEach(function (el) {
      if (el === notChecked) return;
      /* 单项未查时，阴性/阳性仍可直接改选 */
      el.disabled = !!el.closest('[hidden]') || skipAll || (el.type !== 'radio' && !!el.closest('.is-skipped'));
    });
    form.querySelectorAll('.add-record,[data-record-del]').forEach(function (el) { el.disabled = skipAll; });
    computeBmi();
    updateRanges();
    updateProgress();
  }

  /* ---------- 自动计算：BMI = 体重(kg) / 身高(m)² ---------- */
  function computeBmi() {
    var out = form.querySelector('[data-calc="bmi"]');
    if (!out) return;
    var h = parseFloat((form.querySelector('[data-role="height"]') || {}).value);
    var w = parseFloat((form.querySelector('[data-role="weight"]') || {}).value);
    out.textContent = h > 0 && w > 0 ? (w / Math.pow(h / 100, 2)).toFixed(1) : '—';
  }

  /* ---------- 系统受累总开关 ---------- */
  function gateItems(gate) {
    return Array.prototype.slice.call(gate.closest('.form-section').querySelectorAll('[data-show-when] input[type=radio]'));
  }

  function applyGate(gate, value) {
    var items = gateItems(gate);
    if (value === '无') {
      /* 记住原来的选择，误点「无」后改回「有」可以恢复 */
      gate.backup = items.filter(function (el) { return el.checked; });
      items.forEach(function (el) { el.checked = el.value === '无'; });
    } else {
      items.forEach(function (el) { el.checked = (gate.backup || []).indexOf(el) > -1; });
    }
  }

  /* 加总开关之前填过的数据：按各项答案补出总开关 */
  function inferGates() {
    form.querySelectorAll('[data-gate]').forEach(function (gate) {
      if (gate.querySelector('input:checked')) return;
      var items = gateItems(gate), picked = items.filter(function (el) { return el.checked; });
      if (!picked.length) return;
      var allNo = picked.length === items.length / 2 && picked.every(function (el) { return el.value === '无'; });
      gate.querySelector('input[value="' + (allNo ? '无' : '有') + '"]').checked = true;
    });
  }

  function updateRanges() {
    form.querySelectorAll('input[type=range]').forEach(function (el) {
      var out = form.querySelector('output[data-for="' + el.name + '"]');
      if (out) out.textContent = el.classList.contains('untouched') ? '未评分' : el.value;
    });
  }

  /* ---------- 每道题的答案（进度、病例汇总共用） ---------- */
  /* 未查的范围里只算一道题 */
  function isSkipHead(skipped, q) { return skipped === q || skipped.querySelector('[data-label]') === q; }

  function answerOf(q) {
    var skipped = q.closest('.is-skipped');
    if (skipped) return isSkipHead(skipped, q) ? '未查' : '';
    var typed = [], chosen = [];
    q.querySelectorAll('input,textarea,select').forEach(function (el) {
      if (el.disabled || el.type === 'file') return;
      if (el.type === 'radio' || el.type === 'checkbox') { if (el.checked) chosen.push(el.value); }
      else if (el.type === 'range') { if (!el.classList.contains('untouched')) typed.push(el.value); }
      else if (el.value.trim() !== '') typed.push(el.value.trim() + (el.dataset.unit ? ' ' + el.dataset.unit : ''));
    });
    var calc = q.querySelector('[data-calc]');
    if (calc && calc.textContent !== '—') typed.push(calc.textContent);
    if (typed.length && chosen.length) return typed.join('，') + '（' + chosen.join('、') + '）';
    return typed.concat(chosen).join('、');
  }

  function activeQuestions() {
    return Array.prototype.filter.call(form.querySelectorAll('[data-label]'), function (q) {
      var skipped = q.closest('.is-skipped');
      if (skipped && !isSkipHead(skipped, q)) return false;
      return !q.closest('[hidden]') && !q.hasAttribute('data-auto') && !q.hasAttribute('data-upload');
    });
  }

  function updateProgress() {
    var bar = document.getElementById('progressBar');
    var text = document.getElementById('progressText');
    var pct = 0, answered = 0;
    if (notChecked && notChecked.checked) {
      pct = 100;
    } else {
      var qs = activeQuestions();
      qs.forEach(function (q) { if (answerOf(q)) answered++; });
      pct = qs.length ? Math.round(answered / qs.length * 100) : 0;
    }
    if (bar) bar.style.width = pct + '%';
    if (text) text.textContent = '已完成' + pct + '%';
    return answered;
  }

  function buildSummary() {
    if (notChecked && notChecked.checked) return [{ label: '本页检查', value: '未查' }];
    var rows = [];
    form.querySelectorAll('[data-h],[data-label]').forEach(function (el) {
      if (el.closest('[hidden]')) return;
      if (el.hasAttribute('data-h')) {
        var no = el.querySelector('[data-record-no]');
        rows.push({ h: el.dataset.h + (no ? ' ' + no.textContent : '') });
        return;
      }
      var value = answerOf(el);
      if (value) rows.push({ label: el.dataset.label, value: value });
    });
    /* 去掉后面没有内容的小标题 */
    return rows.filter(function (row, i) { return !row.h || (rows[i + 1] && !rows[i + 1].h); });
  }

  /* ---------- 保存 ---------- */
  function persist(markSaved) {
    var recordIds = [];
    if (records) records.querySelectorAll('[data-record]').forEach(function (n) { recordIds.push(Number(n.dataset.recordId)); });
    var skipAll = !!(notChecked && notChecked.checked);
    stored = {
      title: document.title,
      values: collectValues(),
      recordIds: recordIds,
      notChecked: skipAll,
      answered: skipAll ? 1 : updateProgress(),
      summary: buildSummary(),
      saved: markSaved || stored.saved
    };
    SLE.savePage(pid, stored);
  }

  /* ---------- 上传预览（仅本地预览，未上传服务器） ---------- */
  form.addEventListener('change', function (e) {
    var input = e.target;
    if (input.type !== 'file') return;
    var box = input.closest('.upload');
    var preview = box.querySelector('.preview');
    var error = box.querySelector('.error');
    var file = input.files && input.files[0];
    preview.hidden = true;
    error.hidden = true;
    if (!file) return;
    var okType = /^image\/(jpeg|png|gif)$/.test(file.type);
    if (!okType || file.size > 5 * 1024 * 1024) {
      error.textContent = okType ? '图片大小不能超过5M' : '仅支持 jpg、png、gif 格式的图片';
      error.hidden = false;
      input.value = '';
      return;
    }
    preview.querySelector('img').src = URL.createObjectURL(file);
    preview.hidden = false;
  });

  form.addEventListener('input', function (e) {
    if (e.target.type === 'range') e.target.classList.remove('untouched');
    var gate = e.target.closest('[data-gate]');
    if (gate) applyGate(gate, e.target.value);
    refresh();
    persist(false);
  });
  form.addEventListener('change', function () { refresh(); persist(false); });
  form.addEventListener('click', function (e) {
    var el = e.target;
    if (!el.hasAttribute('data-skip') || !el.wasOn) return;
    el.checked = false;
    refresh();
    persist(false);
  });
  form.addEventListener('submit', function (e) { e.preventDefault(); });

  if (saveBtn) {
    saveBtn.addEventListener('click', function () {
      persist(true);
      SLE.toast('已保存');
      var next = saveBtn.dataset.next;
      if (next) setTimeout(function () { location.href = next; }, 350);
    });
  }

  restoreValues(stored.values || {});
  inferGates();
  if (notChecked) notChecked.checked = !!stored.notChecked;
  refresh();
})();
