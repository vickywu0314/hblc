/* 检验页 OCR 识别填充：拍照/选图 → 手机本地识别 → 人工核对 → 填入表单。
   图片只在浏览器里处理，不上传；识别库在 vendor/tesseract/，点选图片后才加载。
   只支持「数值 + 结果性质」的检验页（字段名称表见 ocr-parse.js）。 */
(function () {
  var pid = document.body.dataset.page;
  var page = window.OcrParse && OcrParse.PAGES[pid];
  var form = document.getElementById('pageForm');
  if (!page || !form) return;

  var BASE = new URL('../vendor/tesseract/', location.href).href;
  var SCAN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16"/></svg>';
  var CAMERA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="4"/></svg>';

  var items = Array.prototype.map.call(form.querySelectorAll('.item[data-label]'), function (el) {
    var unit = el.querySelector('.unit');
    return { label: el.dataset.label, input: el.querySelector('.control'), radios: el.querySelectorAll('input[type=radio]'), unit: unit ? unit.textContent : '' };
  });
  var units = {};
  items.forEach(function (it) { units[it.label] = it.unit; });

  var mask = null, review = null, zoom = null, imageUrl = '', job = 0, workerPromise = null, onProgress = null;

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
      '<p class="ocr-tip">当前识别：' + esc(page.name) + '。请把报告放平、拍清楚，尽量只拍表格部分</p>' +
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
  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      if (window.Tesseract) return resolve();
      var s = document.createElement('script');
      s.src = src; s.onload = resolve;
      s.onerror = function () { s.remove(); reject(new Error('load')); };
      document.head.appendChild(s);
    });
  }

  function getWorker() {
    if (!workerPromise) {
      workerPromise = loadScript(BASE + 'tesseract.min.js').then(function () {
        return Tesseract.createWorker('chi_sim', 1, {
          workerPath: BASE + 'worker.min.js', corePath: BASE, langPath: BASE, workerBlobURL: false,
          logger: function (m) { if (onProgress) onProgress(m); }
        });
      }).then(function (w) {
        return w.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' }).then(function () { return w; });
      });
      workerPromise.catch(function () { workerPromise = null; });
    }
    return workerPromise;
  }

  /* 统一尺寸并转灰度：字太小识别不准，图太大手机内存吃不消 */
  function toCanvas(url) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onerror = function () { reject(new Error('image')); };
      img.onload = function () {
        var long = Math.max(img.naturalWidth, img.naturalHeight), scale = Math.min(2000 / long, 2);
        var c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * scale); c.height = Math.round(img.naturalHeight * scale);
        var g = c.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
        g.imageSmoothingQuality = 'high';
        g.drawImage(img, 0, 0, c.width, c.height);
        var d = g.getImageData(0, 0, c.width, c.height), p = d.data;
        for (var i = 0; i < p.length; i += 4) p[i] = p[i + 1] = p[i + 2] = p[i] * 0.299 + p[i + 1] * 0.587 + p[i + 2] * 0.114;
        g.putImageData(d, 0, 0);
        resolve(c);
      };
      img.src = url;
    });
  }

  function linesOf(data) {
    var out = [];
    (data.blocks || []).forEach(function (b) { b.paragraphs.forEach(function (p) { p.lines.forEach(function (l) {
      out.push({ text: l.text, words: l.words.map(function (w) { return { text: w.text, confidence: w.confidence }; }) });
    }); }); });
    return out;
  }

  function start(file) {
    var mine = ++job;
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    imageUrl = URL.createObjectURL(file);
    showBusy();
    onProgress = function (m) {
      if (mine !== job || !mask) return;
      var reading = m.status === 'recognizing text';
      var step = mask.querySelector('.ocr-step'), bar = mask.querySelector('.ocr-bar i');
      if (!step) return;
      step.textContent = reading ? '正在识别 ' + Math.round(m.progress * 100) + '%' : '首次使用需要加载识别组件，请稍候…';
      bar.style.width = (reading ? 30 + m.progress * 70 : 15) + '%';
    };
    var lines;
    toCanvas(imageUrl).then(function (canvas) {
      return getWorker().then(function (w) { return w.recognize(canvas, {}, { text: true, blocks: true }); });
    }).then(function (res) {
      if (mine !== job) return;
      lines = linesOf(res.data);
      var result = OcrParse.parse(lines, pid, units);
      if (Object.keys(result.found).length) return openReview(result);
      var guess = OcrParse.guessPage(lines);
      openSheet(guess && guess.pid !== pid
        ? '没有识别到「' + esc(page.name) + '」的指标，这张报告更像「' + esc(guess.name) + '」。<a href="' + guess.href + '?ocr=1">去「' + esc(guess.name) + '」页识别</a>'
        : '没有识别到「' + esc(page.name) + '」的指标，请换一张更清晰、更平整的照片，或直接手动填写。');
    }).catch(function (err) {
      if (mine !== job) return;
      openSheet(err && err.message === 'image' ? '这张图片打不开，请换成 jpg 或 png 格式的图片。' : '识别组件加载或运行失败，请检查网络后重试，或直接手动填写。');
    });
  }

  /* ---------- 核对 ---------- */
  function rowHtml(name, r, target) {
    var options = '<option value="">' + (target === null ? '不填充' : '待人工确认') + '</option>' + items.map(function (it) {
      return '<option' + (it.label === target ? ' selected' : '') + '>' + esc(it.label) + '</option>';
    }).join('');
    var status = '<option value="">' + (r.value ? '待确认' : '未识别') + '</option>' + ['正常', '异常', '异常但无意义'].map(function (s) {
      return '<option' + (s === r.status ? ' selected' : '') + '>' + s + '</option>';
    }).join('');
    return '<div class="ocr-row"><span class="n">' + esc(name) + '</span><input class="v" value="' + esc(r.value) + '" aria-label="' + esc(name) + '识别结果">' +
      '<span class="u">' + esc(r.unit || '—') + '</span><select class="f" aria-label="' + esc(name) + '匹配字段">' + options + '</select>' +
      '<select class="s" aria-label="' + esc(name) + '异常状态">' + status + '</select>' +
      (r.issues.length ? '<span class="why">' + esc(r.issues.join('；')) + '，请核对' + (target === '' ? '后选择匹配字段' : '') + '</span>' :
        r.unitUnread ? '<span class="why">单位没有识别出来，表单单位是 ' + esc(units[target]) + '，请对照原图核对</span>' : '') + '</div>';
  }

  function paint(row) {
    var s = row.querySelector('.s'), f = row.querySelector('.f'), v = row.querySelector('.v');
    s.className = 's' + (s.value === '正常' ? ' good' : s.value ? ' bad' : '');
    row.classList.toggle('warn', v.value.trim() !== '' && f.value === '' && !row.closest('.ocr-extra'));
  }

  function openReview(result) {
    if (mask) { mask.remove(); mask = null; }
    var empty = { value: '', unit: '', status: '', issues: [], low: null, high: null, arrow: '' };
    var data = [], main = '', extra = '';
    items.forEach(function (it) {
      var r = result.found[it.label] || empty;
      data.push(r);
      main += rowHtml(it.label, r, r.issues.length ? '' : it.label);
    });
    result.extras.forEach(function (r) { data.push(r); extra += rowHtml(r.name, r, null); });
    var got = Object.keys(result.found).length, all = got === items.length;

    review = make('<div class="ocr-review" role="dialog" aria-modal="true" aria-label="识别结果核对"><div class="ocr-head"><button type="button" class="ocr-back" aria-label="返回">‹</button><h2>识别结果核对</h2><span class="ocr-ok' + (all ? '' : ' warn') + '">识别到 ' + got + ' / ' + items.length + ' 项</span></div>' +
      '<div class="ocr-body"><div class="ocr-report"><button type="button" class="ocr-thumb" aria-label="查看原图"><img alt="检验报告"></button><div class="ocr-info"><h3>' + esc(page.name) + '检验报告</h3><label>检查日期<input type="date" class="ocr-date"></label><button type="button" class="ocr-again">' + SCAN + '重新识别</button></div></div>' +
      '<div class="ocr-card"><p>请对照原图核对识别结果，必要时进行修改</p><div class="ocr-row th"><span>指标名称</span><span>识别结果</span><span>单位</span><span>匹配字段</span><span>异常状态</span></div>' + main +
      (extra ? '<details class="ocr-extra"><summary>报告上的其他项目（' + result.extras.length + '），默认不填充</summary>' + extra + '</details>' : '') + '</div>' +
      '<p class="ocr-note">图片和数据仅在本机处理，不会上传<br>异常状态按报告上的参考范围判断，没识别到范围的请手动选择</p></div>' +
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
    picks[labels[0]].it.input.dispatchEvent(new Event('input', { bubbles: true }));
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
