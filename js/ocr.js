/* 检验页 OCR 识别填充：拍照/选图 → 服务器识别 → 人工核对 → 填入表单。
   照片先在手机上缩小，再传给中转服务（server/ocr-relay.mjs），由它调用 OCR 接口；密钥只在服务器上。
   只支持「数值 + 结果性质」的检验页（字段对应表见 ocr-parse.js）。 */
(function () {
  var pid = document.body.dataset.page;
  var page = window.OcrParse && OcrParse.PAGES[pid];
  var form = document.getElementById('pageForm');
  if (!page || !form) return;

  var API = '/h5-ocr/recognize';
  var SCAN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16"/></svg>';
  var CAMERA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="4"/></svg>';

  var items = Array.prototype.map.call(form.querySelectorAll('.item[data-label]'), function (el) {
    var unit = el.querySelector('.unit');
    return { label: el.dataset.label, input: el.querySelector('.control'), radios: el.querySelectorAll('input[type=radio]'), unit: unit ? unit.textContent : '' };
  });
  var units = {};
  items.forEach(function (it) { units[it.label] = it.unit; });

  var mask = null, review = null, zoom = null, imageUrl = '', job = 0, request = null;

  function make(html) {
    var box = document.createElement('div');
    box.innerHTML = html;
    return box.firstElementChild;
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---------- 打开 / 关闭：占一条浏览历史，手机返回键先关闭面板而不是离开页面 ---------- */
  function enter() {
    if (!(history.state && history.state.ocr)) history.pushState({ ocr: true }, '');
    document.body.classList.add('ocr-open');
  }
  function tearDown() {
    job++;
    if (request) { request.abort(); request = null; }
    [mask, review, zoom].forEach(function (el) { if (el) el.remove(); });
    mask = review = zoom = null;
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    imageUrl = '';
    document.body.classList.remove('ocr-open');
  }
  function close() {
    tearDown();
    if (history.state && history.state.ocr) history.back();
  }
  window.addEventListener('popstate', tearDown);

  /* ---------- 上传面板 ---------- */
  function openSheet(errorHtml) {
    enter();
    if (review) { review.remove(); review = null; }
    if (mask) mask.remove();
    mask = make('<div class="ocr-mask"><div class="ocr-sheet" role="dialog" aria-modal="true" aria-label="上传检验报告"><div class="ocr-grip"></div><h2>上传检验报告</h2><div class="ocr-content"></div></div></div>');
    mask.querySelector('.ocr-content').innerHTML =
      (errorHtml ? '<p class="ocr-error">' + errorHtml + '</p>' : '') +
      '<div class="ocr-drop">' + CAMERA + '<span>拍照或上传报告</span><input type="file" accept="image/*" aria-label="拍照或上传报告"></div>' +
      '<p class="ocr-tip">当前识别：' + esc(page.name) + '。请把报告放平、拍清楚，尽量只拍表格部分，不要拍到姓名等个人信息。照片会发送到识别服务（百度智能云）</p>' +
      '<div class="ocr-actions"><span class="ocr-btn solid">拍照<input type="file" accept="image/*" capture="environment" aria-label="拍照"></span>' +
      '<span class="ocr-btn">从相册选择<input type="file" accept="image/*" aria-label="从相册选择"></span></div>';
    mask.addEventListener('click', function (e) { if (e.target === mask) close(); });
    mask.addEventListener('change', function (e) {
      var file = e.target.files && e.target.files[0];
      if (file) start(file);
    });
    document.body.appendChild(mask);
  }

  function showBusy() {
    mask.querySelector('.ocr-content').innerHTML = '<div class="ocr-busy"><img alt="检验报告"><div class="ocr-step">正在准备识别…</div><div class="ocr-bar"><i></i></div><button type="button" class="ocr-btn" style="width:100%">取消</button></div>';
    mask.querySelector('img').src = imageUrl;
    mask.querySelector('button').addEventListener('click', close);
  }

  /* ---------- 识别 ---------- */
  var ERRORS = {
    INVALID_IMAGE: '这张图片无法识别，请换一张更清晰的照片。',
    IMAGE_TOO_LARGE: '图片太大，请重新拍一张。',
    NO_CONTENT_RECOGNIZED: '没有识别到检验项目，请把报告放平、拍清楚后再试。',
    OCR_BUSY: '识别的人有点多，请等几秒再试。',
    TOO_MANY_REQUESTS: '识别太频繁了，请过一分钟再试。',
    OCR_QUOTA_EXCEEDED: '今天的识别次数已用完，请先手动填写。',
    TIMEOUT: '识别超时，请检查网络后再试。',
    NETWORK: '网络连接失败，请检查网络后再试。'
  };

  /* 缩小后重新存成 jpg：上传快，也去掉照片里的拍摄地点等附加信息 */
  function shrink(url) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onerror = function () { reject(new Error('IMAGE')); };
      img.onload = function () {
        var scale = Math.min(1, 2800 / Math.max(img.naturalWidth, img.naturalHeight));
        var c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * scale); c.height = Math.round(img.naturalHeight * scale);
        var g = c.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
        g.imageSmoothingQuality = 'high';
        g.drawImage(img, 0, 0, c.width, c.height);
        /* 画质不能压太低：0.9 时小数点会丢（4.26 读成 426）；只有文件过大才降 */
        (function save(quality) {
          c.toBlob(function (blob) {
            if (!blob) reject(new Error('IMAGE'));
            else if (blob.size > 6 * 1024 * 1024 && quality > 0.9) save(0.9);
            else resolve(blob);
          }, 'image/jpeg', quality);
        })(0.96);
      };
      img.src = url;
    });
  }

  function upload(blob, onProgress) {
    return new Promise(function (resolve, reject) {
      var x = request = new XMLHttpRequest();
      x.open('POST', API);
      x.timeout = 120000;
      x.setRequestHeader('Content-Type', 'image/jpeg');
      x.upload.onprogress = function (e) { if (e.lengthComputable) onProgress(e.loaded / e.total); };
      x.onerror = function () { reject(new Error('NETWORK')); };
      x.ontimeout = function () { reject(new Error('TIMEOUT')); };
      x.onload = function () {
        var body = null;
        try { body = JSON.parse(x.responseText); } catch (e) { /* 网关错误页不是 JSON */ }
        if (body && body.code === 'OK' && body.data) resolve(body.data);
        else reject(new Error((body && body.code) || (x.status === 413 ? 'IMAGE_TOO_LARGE' : 'SERVER')));
      };
      x.send(blob);
    });
  }

  function start(file) {
    var mine = ++job;
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    imageUrl = URL.createObjectURL(file);
    showBusy();
    function step(text, pct) {
      if (mine !== job || !mask) return;
      mask.querySelector('.ocr-step').textContent = text;
      mask.querySelector('.ocr-bar i').style.width = pct + '%';
    }
    shrink(imageUrl).then(function (blob) {
      if (mine !== job) return null;
      step('正在上传…', 5);
      return upload(blob, function (p) {
        if (p < 1) step('正在上传 ' + Math.round(p * 100) + '%', 5 + p * 45);
        else step('正在识别，一般需要几秒…', 75);
      });
    }).then(function (data) {
      if (mine !== job) return;
      request = null;
      var result = OcrParse.fromApi(data, pid, units);
      if (Object.keys(result.found).length) return openReview(result);
      var guess = OcrParse.guessPage(data);
      openSheet(guess && guess.pid !== pid
        ? '没有识别到「' + esc(page.name) + '」的指标，这张报告更像「' + esc(guess.name) + '」。<a href="' + guess.href + '?ocr=1">去「' + esc(guess.name) + '」页识别</a>'
        : '没有识别到「' + esc(page.name) + '」的指标，请换一张更清晰、更平整的照片，或直接手动填写。');
    }).catch(function (err) {
      if (mine !== job) return;
      request = null;
      openSheet(err.message === 'IMAGE' ? '这张图片打不开，请换成 jpg 或 png 格式的图片。' : ERRORS[err.message] || '识别服务暂时不可用，请稍后再试，或直接手动填写。');
    });
  }

  /* ---------- 核对 ---------- */
  function rowHtml(name, r, target, suggest) {
    var options = '<option value="">' + (target === null ? '不填充' : '待人工确认') + '</option>' + items.map(function (it) {
      return '<option' + (it.label === target ? ' selected' : '') + '>' + esc(it.label) + '</option>';
    }).join('');
    var status = '<option value="">' + (r.value ? '待确认' : '未识别') + '</option>' + ['正常', '异常', '异常但无意义'].map(function (s) {
      return '<option' + (s === r.status ? ' selected' : '') + '>' + s + '</option>';
    }).join('');
    return '<div class="ocr-row"><span class="n">' + esc(name) + (r.rawRange ? '<small>参考 <b>' + esc(r.rawRange) + '</b></small>' : '') + '</span><input class="v" value="' + esc(r.value) + '" aria-label="' + esc(name) + '识别结果">' +
      '<span class="u">' + esc(r.unit || '—') + '</span><select class="f" aria-label="' + esc(name) + '匹配字段">' + options + '</select>' +
      '<select class="s" aria-label="' + esc(name) + '异常状态">' + status + '</select>' +
      (r.issues.length || r.note ? '<span class="why">' + esc(r.issues.concat(r.note || []).join('；')) +
        (r.issues.length && r.value && suggest ? '<button type="button" class="ocr-yes" data-label="' + esc(suggest) + '">核对无误，填入</button>' : '') + '</span>' : '') + '</div>';
  }

  function paint(row) {
    var s = row.querySelector('.s'), f = row.querySelector('.f'), v = row.querySelector('.v');
    s.className = 's' + (s.value === '正常' ? ' good' : s.value ? ' bad' : '');
    row.classList.toggle('warn', v.value.trim() !== '' && f.value === '' && !row.closest('.ocr-extra'));
  }

  function openReview(result) {
    if (mask) { mask.remove(); mask = null; }
    var empty = { value: '', unit: '', status: '', issues: [], low: null, high: null, note: '' };
    var data = [], main = '', extra = '';
    items.forEach(function (it) {
      var r = result.found[it.label] || empty;
      data.push(r);
      main += rowHtml(it.label, r, r.issues.length ? '' : it.label, it.label);
    });
    result.extras.forEach(function (r) { data.push(r); extra += rowHtml(r.name, r, null); });
    var got = Object.keys(result.found).length, all = got === items.length;

    review = make('<div class="ocr-review" role="dialog" aria-modal="true" aria-label="识别结果核对"><div class="ocr-head"><button type="button" class="ocr-back" aria-label="返回">‹</button><h2>识别结果核对</h2><span class="ocr-ok' + (all ? '' : ' warn') + '">识别到 ' + got + ' / ' + items.length + ' 项</span></div>' +
      '<div class="ocr-body"><div class="ocr-report"><button type="button" class="ocr-thumb" aria-label="查看原图"><img alt="检验报告"></button><div class="ocr-info"><h3>' + esc(page.name) + '检验报告</h3><label>检查日期<input type="date" class="ocr-date"></label><button type="button" class="ocr-again">' + SCAN + '重新识别</button></div></div>' +
      '<div class="ocr-card"><p>请对照原图核对识别结果，必要时进行修改</p><div class="ocr-row th"><span>指标名称</span><span>识别结果</span><span>单位</span><span>匹配字段</span><span>异常状态</span></div>' + main +
      (extra ? '<details class="ocr-extra"><summary>报告上的其他项目（' + result.extras.length + '），默认不填充</summary>' + extra + '</details>' : '') + '</div>' +
      '<p class="ocr-note">照片仅用于本次识别，本站不保存<br>异常状态按报告上的参考范围或标志判断，请对照原图核对参考范围</p></div>' +
      '<div class="ocr-foot"><div class="ocr-actions"><button type="button" class="ocr-btn cancel">取消</button><button type="button" class="ocr-btn solid confirm">确认填充</button></div></div></div>');
    review.querySelector('.ocr-thumb img').src = imageUrl;
    review.querySelector('.ocr-date').value = result.date;
    var rows = review.querySelectorAll('.ocr-row:not(.th)');
    rows.forEach(function (row, i) {
      paint(row);
      row.querySelector('.v').addEventListener('input', function (e) {
        row.querySelector('.s').value = OcrParse.judge(e.target.value.trim(), data[i]);
        paint(row);
      });
      row.addEventListener('change', function () { paint(row); });
      var yes = row.querySelector('.ocr-yes');
      if (yes) yes.addEventListener('click', function () {
        row.querySelector('.f').value = yes.dataset.label;
        yes.remove();
        paint(row);
      });
    });
    review.querySelector('.ocr-thumb').addEventListener('click', function () {
      zoom = make('<div class="ocr-zoom"><img alt="检验报告原图，点击关闭"></div>');
      zoom.querySelector('img').src = imageUrl;
      zoom.addEventListener('click', function () { zoom.remove(); zoom = null; });
      document.body.appendChild(zoom);
    });
    review.querySelector('.ocr-back').addEventListener('click', close);
    review.querySelector('.cancel').addEventListener('click', close);
    review.querySelector('.ocr-again').addEventListener('click', function () { openSheet(); });
    review.querySelector('.confirm').addEventListener('click', function () { fill(rows); });
    document.body.appendChild(review);
  }

  function fill(rows) {
    var picks = {}, skipped = 0, problem = '';
    rows.forEach(function (row) {
      var value = row.querySelector('.v').value.trim(), label = row.querySelector('.f').value;
      if (!value) return;
      if (!label) { if (!row.closest('.ocr-extra')) skipped++; return; }
      if (picks[label]) problem = problem || '「' + label + '」匹配了两次，请修改';
      var it = items.filter(function (x) { return x.label === label; })[0];
      if (it.input.type === 'number' && !/^-?\d+(\.\d+)?$/.test(value)) problem = problem || '「' + label + '」的结果不是数字';
      picks[label] = { it: it, value: value, status: row.querySelector('.s').value };
    });
    var labels = Object.keys(picks);
    if (!problem && !labels.length) problem = '没有可填充的结果';
    if (problem) { SLE.toast(problem); return; }

    labels.forEach(function (label) {
      var p = picks[label];
      p.it.input.value = p.value;
      /* 状态没确认就清空，避免新数值配着旧的「正常/异常」 */
      p.it.radios.forEach(function (r) { r.checked = r.value === p.status; });
    });
    var date = review.querySelector('.ocr-date').value, dateInput = form.querySelector('input[type=date]');
    if (date && dateInput) dateInput.value = date;
    /* 异常状态以报告为准，不让表单按通用参考范围重新判断 */
    var filled = new Event('input', { bubbles: true });
    filled.keepStatus = true;
    picks[labels[0]].it.input.dispatchEvent(filled);
    close();
    SLE.toast('已填充 ' + labels.length + ' 项' + (skipped ? '，' + skipped + ' 项未确认未填充' : '，请检查后保存'));
  }

  /* ---------- 入口 ---------- */
  document.body.classList.add('has-ocr');
  /* 圆形悬浮按钮：点一下打开面板；按住可拖动，松手贴到左右边缘，位置在各检验页之间保持 */
  var fab = make('<button type="button" class="ocr-fab" aria-label="OCR识别填充">' + SCAN + '<span>OCR</span></button>');
  var FAB_KEY = 'sle:ocrFab', GAP = 10, drag = null, dragged = false, spot = null;
  function place(x, y) {
    var maxX = document.documentElement.clientWidth - fab.offsetWidth - GAP, maxY = window.innerHeight - fab.offsetHeight - GAP;
    fab.style.left = Math.max(GAP, Math.min(maxX, x)) + 'px';
    fab.style.top = Math.max(GAP, Math.min(maxY, y)) + 'px';
    fab.style.right = fab.style.bottom = 'auto';
  }
  function dock() { if (spot) place(spot.left ? 0 : 1e5, spot.y * window.innerHeight); }
  fab.addEventListener('pointerdown', function (e) {
    var r = fab.getBoundingClientRect();
    drag = { x: e.clientX, y: e.clientY, left: r.left, top: r.top };
    dragged = false;
    fab.setPointerCapture(e.pointerId);
  });
  fab.addEventListener('pointermove', function (e) {
    if (!drag) return;
    var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!dragged && Math.abs(dx) + Math.abs(dy) < 8) return;
    dragged = true;
    fab.classList.add('dragging');
    place(drag.left + dx, drag.top + dy);
  });
  function drop() {
    if (!drag) return;
    drag = null;
    fab.classList.remove('dragging');
    if (!dragged) return;
    var r = fab.getBoundingClientRect();
    spot = { left: r.left + r.width / 2 < document.documentElement.clientWidth / 2, y: r.top / window.innerHeight };
    try { sessionStorage.setItem(FAB_KEY, JSON.stringify(spot)); } catch (e) { /* 存不了就只在本页生效 */ }
    dock();
  }
  fab.addEventListener('pointerup', drop);
  fab.addEventListener('pointercancel', drop);
  fab.addEventListener('click', function () {
    if (dragged) { dragged = false; return; }
    openSheet();
  });
  document.body.appendChild(fab);
  try { spot = JSON.parse(sessionStorage.getItem(FAB_KEY)); } catch (e) { spot = null; }
  dock();
  window.addEventListener('resize', dock);

  if (new URLSearchParams(location.search).get('ocr') === '1') {
    history.replaceState(null, '', location.pathname);
    openSheet();
  }
})();
