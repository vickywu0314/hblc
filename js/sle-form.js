/* 各模块表单页的公共行为：回填、条件显示、未查、多条记录、进度、保存与跳转。
   页面约定：
   - <body data-page="p05">            原型页面 ID，作为存储键
   - [data-label]                      一道题（进度以它为单位）
   - [data-show-when="字段名=值1|值2"]  满足条件才显示；[data-hide-when] 相反
   - [data-gate]                       系统受累总开关：选「无」时本组各项一并记为「无」并收起
   - #notChecked                       「未查」开关，勾选后本页其余项目置灰
   - [data-skip]                       单项「未查」（在标题右侧）：选中后该项其余内容置灰且不保存，再点一次取消；
                                       该项已填数值/文字（或勾选多选项）时按钮自动隐藏
   - #recordTpl / #records / #addRecord 多条记录（模板里的 __IDX__ 会替换为序号）
   - input[data-drug="0|1|2"]          药名联想：0 全部 / 1 西药 / 2 中成药
   - .upload 里的 input[type=hidden]    上传成功后的图片地址，随表单一起提交
   - [data-score]                      量表总分，计分规则在 sle-rules.js
   - input[data-exclusive]             与同组其他选项互斥，勾选后其他选项置灰
   - <body data-default="无">           第一次打开时单选题默认选中的值
   - 必填项、检验参考范围也在 sle-rules.js
   - #saveBtn[data-next]               保存（提交该模块到后端）成功后跳转的地址 */
(function () {
  var form = document.getElementById('pageForm');
  if (!form || !window.SLE || !SLE.visit()) return;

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
      persist();
    });
    records.addEventListener('click', function (e) {
      var del = e.target.closest('[data-record-del]');
      if (!del) return;
      del.closest('[data-record]').remove();
      renumberRecords();
      refresh();
      persist();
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
    form.querySelectorAll('[data-exclusive]').forEach(function (el) {
      if (el.checked) others(el).forEach(function (o) { o.checked = false; });
    });
    form.querySelectorAll('[data-show-when],[data-hide-when]').forEach(function (el) {
      el.hidden = el.dataset.showWhen ? !matches(el.dataset.showWhen) : matches(el.dataset.hideWhen);
      /* 附属选项随主选项一起取消 */
      if (el.hidden && el.classList.contains('sub')) el.querySelector('input').checked = false;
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
    form.querySelectorAll('[data-exclusive]').forEach(function (el) {
      if (el.checked) others(el).forEach(function (o) { o.disabled = true; });
    });
    form.querySelectorAll('.add-record,[data-record-del]').forEach(function (el) { el.disabled = skipAll; });
    computeBmi();
    computeScores();
    updateRanges();
    updateProgress();
    markRequired();
    if (requiredBar && !requiredBar.hidden) showMissing(missingRequired());
  }

  /* ---------- 自动计算：BMI = 体重(kg) / 身高(m)² ---------- */
  function computeBmi() {
    var out = form.querySelector('[data-calc="bmi"]');
    if (!out) return;
    var h = parseFloat((form.querySelector('[data-role="height"]') || {}).value);
    var w = parseFloat((form.querySelector('[data-role="weight"]') || {}).value);
    out.textContent = h > 0 && w > 0 ? (w / Math.pow(h / 100, 2)).toFixed(1) : '—';
  }

  /* 同名的其他选项 */
  function others(el) {
    return Array.prototype.filter.call(form.querySelectorAll('[name="' + el.name + '"]'), function (o) { return o !== el; });
  }

  /* ---------- 量表总分 ---------- */
  function computeScores() {
    form.querySelectorAll('[data-score]').forEach(function (out) {
      var r = SLE_RULES.SCORES[out.dataset.score].calc(collectValues());
      out.textContent = r.value === undefined ? '—' : r.value;
      var hint = out.parentNode.querySelector('.hint');
      hint.textContent = r.tip || '';
      hint.hidden = !r.tip;
    });
  }

  /* ---------- 检验参考范围：显示范围，手工填数值时自动选正常/异常（仍可改选） ---------- */
  var basic = SLE.loadPage('p05'), gender = basic ? basic.values.p05_f004 : '';

  function showRefs() {
    form.querySelectorAll('.item .control').forEach(function (el) {
      var text = SLE_RULES.rangeText(el.name);
      if (!text) return;
      var p = document.createElement('p'), female = SLE_RULES.bySex(el.name);
      p.className = 'hint ref';
      p.textContent = '参考范围' + (female ? '（女性）' : '') + '：' + text + (female && gender !== '女' ? '，请按报告单判断' : '');
      el.closest('.item').querySelector('.title-row').insertAdjacentElement('afterend', p);
    });
  }

  function autoJudge(el) {
    if (!SLE_RULES.rangeText(el.name) || (SLE_RULES.bySex(el.name) && gender !== '女')) return;
    var result = SLE_RULES.judge(el.name, el.value, gender);
    var radios = Array.prototype.slice.call(el.closest('.item').querySelectorAll('input[type=radio]:not([data-skip])'));
    /* 已选「异常但无意义」且数值仍异常时保留 */
    if (result === '异常' && radios.some(function (r) { return r.checked && r.value === '异常但无意义'; })) return;
    radios.forEach(function (r) { r.checked = r.value === result; });
  }

  /* ---------- 必填 ---------- */
  var required = SLE_RULES.REQUIRED[pid] || {};
  var requiredBar = null;

  function questionOf(name) {
    var el = form.querySelector('[name="' + name + '"]:not([data-skip])');
    return el ? el.closest('[data-label]') : null;
  }

  function isAnswered(q) {
    if (!q.classList.contains('item')) return !!answerOf(q);
    return q.classList.contains('is-skipped') || q.querySelector('.control').value.trim() !== '';
  }

  function recordNodes() { return records ? Array.prototype.slice.call(records.querySelectorAll('[data-record]')) : []; }

  function recordEmpty(node) {
    return !Array.prototype.some.call(node.querySelectorAll('input,textarea'), function (el) {
      return el.type === 'radio' ? el.checked : el.type !== 'file' && el.value.trim() !== '';
    });
  }

  /* 当前条件下的必填题：[{ label, qs }]，qs 里有一题已填即可 */
  function requiredGroups() {
    var out = [];
    function one(name) { var q = questionOf(name); if (q) out.push({ label: q.dataset.label, qs: [q] }); }
    if (required.all) activeQuestions().forEach(function (q) { out.push({ label: q.dataset.label, qs: [q] }); });
    (required.each || []).forEach(function (s) { one(pid + '_' + s); });
    (required.any || []).forEach(function (g) {
      out.push({ label: g[0], qs: g[1].map(function (s) { return questionOf(pid + '_' + s); }) });
    });
    (required.when || []).forEach(function (w) {
      if (valueOf(pid + '_' + w[0]).indexOf(w[1]) > -1) w[2].forEach(function (s) { one(pid + '_' + s); });
    });
    if (required.record) recordNodes().forEach(function (node, i, all) {
      if (recordEmpty(node) && !all.every(recordEmpty)) return; /* 多加的空白记录不提交，也不算漏填 */
      required.record.forEach(function (s) { one(pid + '_' + s + '__' + node.dataset.recordId); });
    });
    return out;
  }

  function markRequired() {
    form.querySelectorAll('.req').forEach(function (el) { el.classList.remove('req'); });
    requiredGroups().forEach(function (g) { g.qs.forEach(function (q) { q.classList.add('req'); }); });
  }

  function missingRequired() {
    /* 一条用药记录都没写：可能本次没有用药，单独提示，不算漏填 */
    if (required.record && recordNodes().every(recordEmpty)) return { none: true, list: [] };
    return { list: requiredGroups().filter(function (g) { return !g.qs.some(isAnswered); }) };
  }

  /* 漏填提示：可以回去补，也可以先保存（模块不会显示为已完成） */
  function showMissing(miss) {
    form.querySelectorAll('.is-missing').forEach(function (el) { el.classList.remove('is-missing'); });
    var open = miss.none || miss.list.length;
    if (!requiredBar) {
      if (!open) return;
      requiredBar = document.createElement('div');
      requiredBar.className = 'required-bar';
      requiredBar.innerHTML = '<p></p><button type="button"></button>';
      requiredBar.querySelector('button').addEventListener('click', function () { save(!!requiredBar.none); });
      saveBtn.parentNode.insertBefore(requiredBar, saveBtn);
    }
    requiredBar.hidden = !open;
    requiredBar.none = miss.none;
    if (!open) return;
    miss.list.forEach(function (g) { g.qs.forEach(function (q) { q.classList.add('is-missing'); }); });
    var labels = miss.list.slice(0, 3).map(function (g) { return g.label; }).join('、');
    requiredBar.querySelector('p').textContent = miss.none ? '还没有填写用药记录。如果本次没有用药，可以直接保存。' :
      '还有 ' + miss.list.length + ' 项必填未填：' + labels + (miss.list.length > 3 ? ' 等' : '') + '。';
    requiredBar.querySelector('button').textContent = miss.none ? '本次没有用药，直接保存' : '先保存，稍后补填';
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

  /* ---------- 每道题的答案（算进度用） ---------- */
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

  /* ---------- 保存 ---------- */
  /* 不提交的控件：按条件收起的、整页未查的。系统受累选「无」时收起的各项已记为「无」，照常提交 */
  function hiddenNames() {
    var on = {}, off = {};
    namedInputs().forEach(function (el) {
      var sec = el.closest('.form-section');
      var gated = el.closest('[hidden]') && sec && sec.querySelector('[data-gate]');
      (el.disabled && !gated ? off : on)[el.name] = true;
    });
    return Object.keys(off).filter(function (n) { return !on[n]; });
  }

  /* saved：true / false 改为已完成 / 未完成，其他值保持原状态 */
  function persist(saved) {
    var recordIds = [];
    if (records) records.querySelectorAll('[data-record]').forEach(function (n) { recordIds.push(Number(n.dataset.recordId)); });
    var skipAll = !!(notChecked && notChecked.checked);
    stored = {
      values: collectValues(),
      hidden: hiddenNames(),
      recordIds: recordIds,
      notChecked: skipAll,
      answered: skipAll ? 1 : updateProgress(),
      saved: typeof saved === 'boolean' ? saved : stored.saved
    };
    SLE.savePage(pid, stored);
  }

  /* ---------- 图片上传 ---------- */
  var uploading = 0;

  function showImage(box) {
    var url = box.querySelector('input[type=hidden]').value;
    var preview = box.querySelector('.preview');
    preview.hidden = !url;
    if (!url) return;
    preview.querySelector('img').src = url;
    if (preview.querySelector('button')) return;
    var del = document.createElement('button');
    del.type = 'button';
    del.className = 'preview-del';
    del.textContent = '删除图片';
    del.addEventListener('click', function () {
      box.querySelector('input[type=hidden]').value = '';
      showImage(box);
      persist();
    });
    preview.appendChild(del);
  }

  form.addEventListener('change', async function (e) {
    var input = e.target;
    if (input.type !== 'file') return;
    var box = input.closest('.upload');
    var error = box.querySelector('.error');
    var label = box.querySelector('.upload-box span');
    var file = input.files && input.files[0];
    error.hidden = true;
    if (!file) return;
    var okType = /^image\/(jpeg|png|gif)$/.test(file.type);
    if (!okType || file.size > 5 * 1024 * 1024) {
      error.textContent = okType ? '图片大小不能超过5M' : '仅支持 jpg、png、gif 格式的图片';
      error.hidden = false;
      input.value = '';
      return;
    }
    uploading++;
    input.disabled = true;
    label.textContent = '正在上传…';
    try {
      box.querySelector('input[type=hidden]').value = await SleApi.upload(file);
      showImage(box);
      persist();
    } catch (err) {
      error.textContent = err.message;
      error.hidden = false;
    }
    uploading--;
    input.disabled = false;
    input.value = '';
    label.textContent = '点击上传图片';
  });

  /* ---------- 药名联想 ---------- */
  var drugList = document.createElement('ul'), drugTimer, drugAsk = 0;
  drugList.className = 'drug-list';
  drugList.hidden = true;

  function closeDrugs() { clearTimeout(drugTimer); drugAsk++; drugList.hidden = true; }

  form.addEventListener('input', function (e) {
    var input = e.target;
    if (!input.hasAttribute('data-drug')) return;
    closeDrugs();
    var kw = input.value.trim();
    if (!kw) return;
    drugTimer = setTimeout(async function () {
      var ask = ++drugAsk, names;
      try { names = await SleApi.drugs(input.dataset.drug, kw); } catch (err) { return; } /* 联想失败不影响手工填写 */
      if (ask !== drugAsk || !names.length || document.activeElement !== input) return;
      drugList.innerHTML = '';
      names.slice(0, 20).forEach(function (n) {
        var li = document.createElement('li');
        li.textContent = n;
        drugList.appendChild(li);
      });
      drugList.target = input;
      input.insertAdjacentElement('afterend', drugList);
      drugList.hidden = false;
    }, 300);
  });
  /* 用 mousedown：赶在输入框失去焦点之前 */
  drugList.addEventListener('mousedown', function (e) {
    e.preventDefault();
    if (e.target.tagName !== 'LI') return;
    drugList.target.value = e.target.textContent;
    closeDrugs();
    refresh();
    persist();
  });
  form.addEventListener('focusout', function (e) { if (e.target.hasAttribute('data-drug')) closeDrugs(); });

  form.addEventListener('input', function (e) {
    if (e.target.type === 'range') e.target.classList.remove('untouched');
    var gate = e.target.closest('[data-gate]');
    if (gate) applyGate(gate, e.target.value);
    if (!e.keepStatus && e.target.closest('.item') && e.target.classList.contains('control')) autoJudge(e.target);
    refresh();
    persist();
  });
  form.addEventListener('change', function () { refresh(); persist(); });
  form.addEventListener('click', function (e) {
    var el = e.target;
    if (!el.hasAttribute('data-skip') || !el.wasOn) return;
    el.checked = false;
    refresh();
    persist();
  });
  form.addEventListener('submit', function (e) { e.preventDefault(); });

  async function save(complete) {
    if (uploading) { SLE.toast('图片正在上传，请稍候'); return; }
    var label = saveBtn.textContent, wasSaved = stored.saved;
    var bar = requiredBar && requiredBar.querySelector('button');
    persist(complete);
    saveBtn.disabled = true;
    if (bar) bar.disabled = true;
    saveBtn.textContent = '正在保存…';
    try {
      await SLE.submit(SLE.moduleOf(pid).key);
      SLE.toast('已保存');
      var next = saveBtn.dataset.next;
      if (next) { setTimeout(function () { location.href = next; }, 350); return; }
    } catch (e) {
      /* 没有提交成功：内容仍在本页，恢复原来的完成状态，可再点一次 */
      persist(!!wasSaved);
      SLE.toast(e.message, 3500);
    }
    saveBtn.disabled = false;
    if (bar) bar.disabled = false;
    saveBtn.textContent = label;
  }

  if (saveBtn) {
    saveBtn.addEventListener('click', function () {
      var miss = missingRequired();
      if (!miss.none && !miss.list.length) { save(true); return; }
      showMissing(miss);
      if (miss.none) requiredBar.scrollIntoView({ block: 'center' });
      else {
        miss.list[0].qs[0].scrollIntoView({ block: 'center' });
        SLE.toast('还有 ' + miss.list.length + ' 项必填未填', 2500);
      }
    });
  }

  restoreValues(stored.values || {});
  inferGates();
  if (document.body.dataset.default && !SLE.loadPage(pid)) {
    form.querySelectorAll('input[type=radio][value="' + document.body.dataset.default + '"]').forEach(function (el) { el.checked = true; });
  }
  showRefs();
  if (notChecked) notChecked.checked = !!stored.notChecked;
  form.querySelectorAll('.upload').forEach(showImage);
  refresh();
})();
