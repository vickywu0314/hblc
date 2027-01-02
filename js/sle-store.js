/* 病例草稿：填写中的内容放在 sessionStorage（关闭标签页即清除），点「保存」时按模块提交到后端。
   草稿 = { visit: 当前患者和随访, pages: { p05: {...}, ... } }。页面脚本只依赖 window.SLE。
   页面数据 = { values: 控件值, hidden: 不提交的控件, recordIds, notChecked, answered, saved, dirty } */
(function () {
  var KEY = 'sle:draft';
  var FIELDS = window.SLE_FIELDS;

  /* 主页的 11 个模块。pages 为该模块包含的原型页面 ID（对应 docs/prototype/screens.json）。
     baseOnly = 只在初次（基线）录入。
     rule: all = 全部页面保存后算完成；any = 任意一页保存即算完成（辨证施治按实际证型填写）。 */
  var MODULES = [
    { key: 'jbxx', name: '基本信息', pages: ['p05', 'p06'], rule: 'all', baseOnly: true },
    { key: 'jwbs', name: '既往病史及合并症', pages: ['p07', 'p08'], rule: 'all', baseOnly: true },
    { key: 'zls', name: 'SLE治疗史', pages: ['p09'], rule: 'all', baseOnly: true },
    { key: 'zhpg', name: 'SLE疾病综合评估', pages: ['p11', 'p12', 'p13', 'p14', 'p15', 'p16', 'p17', 'p18', 'p19', 'p20', 'p21', 'p22', 'p23', 'p24', 'p25'], rule: 'all' },
    { key: 'zysm', name: '中医舌脉', pages: ['p26'], rule: 'all' },
    { key: 'bzsz', name: '中医辨证施治', pages: ['p28', 'p29', 'p30', 'p31', 'p32', 'p33', 'p34', 'p35', 'p36'], rule: 'any' },
    { key: 'zcy', name: '中成药用药记录', pages: ['p37'], rule: 'all' },
    { key: 'xy', name: '西药', pages: ['p38'], rule: 'all' },
    { key: 'jy', name: '检验', pages: ['p39', 'p40', 'p41', 'p42', 'p43', 'p44', 'p45', 'p46', 'p47', 'p48', 'p49', 'p50', 'p51'], rule: 'all' },
    { key: 'fzjc', name: '辅助检查', pages: ['p52', 'p53', 'p54'], rule: 'all' },
    { key: 'blsj', name: '不良事件', pages: ['p55'], rule: 'all' }
  ];
  var PARTS = MODULES.map(function (m) { return m.key; });
  /* 新增随访时从上一条带入的、一般不变的人口学资料 */
  var CARRY = ['birthDate', 'gender', 'ethnicity', 'ethnicityOther', 'residence', 'occupation', 'occupationOther', 'education', 'annualCost', 'insuranceType', 'marriage'];

  function moduleOf(pid) {
    return MODULES.filter(function (m) { return m.pages.indexOf(pid) > -1; })[0];
  }

  /* ---------- 草稿读写 ---------- */
  function read() {
    try { return JSON.parse(sessionStorage.getItem(KEY)) || null; } catch (e) { return null; }
  }

  function write(draft) {
    try { sessionStorage.setItem(KEY, JSON.stringify(draft)); return true; } catch (e) { return false; }
  }

  function loadCase() { return read() || { visit: null, pages: {} }; }
  function visit() { return loadCase().visit; }
  function loadPage(pid) { return loadCase().pages[pid] || null; }

  function savePage(pid, data) {
    var c = loadCase();
    data.dirty = true;
    c.pages[pid] = data;
    if (!write(c)) toast('手机存储空间不足，内容未能暂存', 3000);
  }

  function isDirty() {
    var c = loadCase();
    return Object.keys(c.pages).some(function (p) { return c.pages[p].dirty; });
  }

  /* 打开别的记录前确认：草稿只有一份 */
  function confirmLeave() {
    var v = visit();
    return !isDirty() || confirm('患者「' + (v ? v.name : '') + '」还有填写后没有点保存的内容，继续将放弃这些内容。是否继续？');
  }

  /* 记录已在后端删除：草稿正好是它时一并清掉 */
  function forget(caseId) {
    var v = visit();
    if (v && v.caseId === Number(caseId)) sessionStorage.removeItem(KEY);
  }

  function today() {
    var d = new Date(), pad = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  /* ---------- 字段换算：控件值 ↔ 接口字段 ---------- */
  function setPath(obj, path, value) {
    var keys = path.split('.');
    for (var i = 0; i < keys.length - 1; i++) {
      if (obj[keys[i]] == null) obj[keys[i]] = /^\d+$/.test(keys[i + 1]) ? [] : {};
      obj = obj[keys[i]];
    }
    obj[keys[i]] = value;
  }

  function getPath(obj, path) {
    return path.split('.').reduce(function (o, k) { return o == null ? undefined : o[k]; }, obj);
  }

  function isEmpty(v) { return v == null || v === '' || (Array.isArray(v) && !v.length); }

  /* 把一页的值写进 target；suffix 是多条记录的后缀 */
  function writeFields(pid, page, target, suffix) {
    var hidden = page.hidden || [];
    FIELDS[pid].f.forEach(function (row) {
      if (row.length === 1) return;
      var name = pid + '_' + row[0] + (suffix || '');
      var many = /\[\]$/.test(row[1]);
      var v = hidden.indexOf(name) > -1 ? undefined : page.values[name];
      if (many) v = v || [];
      else if (Array.isArray(v)) v = v.join('、');
      else if (v === undefined) v = '';
      setPath(target, row[1].replace('[]', ''), v);
    });
  }

  function hasValue(o) {
    return Object.keys(o).some(function (k) { return !isEmpty(o[k]); });
  }

  function buildModule(key, c) {
    var m = MODULES[PARTS.indexOf(key)];
    var out = {};
    m.pages.forEach(function (pid) {
      var F = FIELDS[pid], page = c.pages[pid];
      if (!page) {
        if (key !== 'jbxx') return;
        page = { values: {} };
      }
      var target = F.box ? (out[F.box] = out[F.box] || {}) : out;
      if (F.list) {
        target[F.list] = (page.recordIds || []).map(function (id) {
          var item = {};
          writeFields(pid, page, item, '__' + id);
          return item;
        }).filter(hasValue);
      } else {
        writeFields(pid, page, target);
      }
      if (page.notChecked !== undefined && F.mod === 'fzjc') target.notChecked = !!page.notChecked;
      if (F.box) {
        var same = m.pages.filter(function (p) { return FIELDS[p].box === F.box; });
        target.finish = pagesState(same, 'all', c) === 'done';
        var score = SLE_RULES.SCORES[F.box];
        if (score && score.page === pid) target.totalScore = score.calc(page.values).value || '';
      }
    });
    if (out.drugs) out.drugs = out.drugs.filter(hasValue);
    if (key === 'jbxx') {
      out.name = c.visit.name;
      out.idCard = c.visit.idCard;
      var h = parseFloat(out.height), w = parseFloat(out.weight);
      out.bmi = h > 0 && w > 0 ? (w / Math.pow(h / 100, 2)).toFixed(1) : '';
    }
    out.finish = pagesState(m.pages, m.rule, c) === 'done';
    return out;
  }

  function readPage(pid, mod) {
    var F = FIELDS[pid];
    var src = F.box ? mod[F.box] : mod;
    if (!src) return null;
    var page = { values: {}, hidden: [], recordIds: [], notChecked: !!src.notChecked, answered: 0, saved: false, dirty: false };
    var total = 0;
    function take(from, suffix) {
      F.f.forEach(function (row) {
        if (row.length === 1) return;
        total++;
        var v = getPath(from, row[1].replace('[]', ''));
        if (isEmpty(v)) return;
        page.values[pid + '_' + row[0] + suffix] = Array.isArray(v) ? v : String(v);
        page.answered++;
      });
    }
    if (F.list) {
      (src[F.list] || []).forEach(function (item, i) { page.recordIds.push(i + 1); take(item, '__' + (i + 1)); });
    } else {
      take(src, '');
    }
    page.saved = !!src.finish || (total > 0 && page.answered === total);
    return page.saved || page.answered || page.notChecked ? page : null;
  }

  function readDetail(d) {
    var pages = {};
    MODULES.forEach(function (m) {
      if (!d[m.key]) return;
      m.pages.forEach(function (pid) {
        var p = readPage(pid, d[m.key]);
        if (p) pages[pid] = p;
      });
    });
    return pages;
  }

  /* ---------- 新建 / 打开 / 提交 ---------- */
  function begin(v, jbxx) {
    var pages = jbxx ? readDetail({ jbxx: jbxx }) : {};
    if (!write({ visit: v, pages: pages })) throw new Error('手机存储空间不足，请清理后重试');
  }

  /* 新患者：出生日期、性别可由身份证号得出，先带入，页面上仍可改 */
  function startPatient(name, idCard) {
    var b = idCard.slice(6, 14), birth = b.slice(0, 4) + '-' + b.slice(4, 6) + '-' + b.slice(6);
    begin({ caseId: null, patientId: null, name: name, idCard: idCard, researchNo: '', visitDate: today(), baseline: true, known: [] },
      { birthDate: isNaN(new Date(birth)) ? '' : birth, gender: Number(idCard.charAt(16)) % 2 ? '男' : '女' });
  }

  /* 给已有患者新增一次随访；known 为已有记录的 id，用于超时后判断是否其实已建好 */
  async function startVisit(patient, visits) {
    var carry = {}, name = patient.name, idCard = patient.idCard || '', researchNo = patient.researchNo || '';
    if (visits.length) {
      var d = await SleApi.detail(patient.patientId, visits[0].caseId, ['jbxx']);
      var j = d.jbxx || {};
      CARRY.forEach(function (k) { carry[k] = j[k]; });
      name = d.name || j.name || name;
      idCard = d.idCard || j.idCard || idCard;
      researchNo = d.researchNo || researchNo;
    }
    begin({
      caseId: null, patientId: Number(patient.patientId), name: name, idCard: idCard, researchNo: researchNo,
      visitDate: today(), baseline: !visits.length, known: visits.map(function (v) { return v.caseId; }),
      baseDate: visits.length ? visits[visits.length - 1].date : ''
    }, carry);
  }

  /* baseDate = 基线访问的日期：随访日期不能早于它（记录按日期排序，最早的一条算基线） */
  async function openVisit(patient, caseId, baseline, baseDate) {
    if (!write(await fetchVisit(patient, caseId, baseline, baseDate))) throw new Error('手机存储空间不足，请清理后重试');
  }

  /* 从后端取一条随访，整理成草稿结构（不写入草稿）；导出病历也用它 */
  async function fetchVisit(patient, caseId, baseline, baseDate) {
    var d = await SleApi.detail(patient.patientId, caseId, PARTS);
    var j = d.jbxx || {};
    return {
      visit: {
        caseId: Number(caseId), patientId: Number(patient.patientId), name: d.name || j.name || patient.name, idCard: d.idCard || j.idCard || patient.idCard || '',
        researchNo: d.researchNo || '', visitDate: String(d.visitDate || '').slice(0, 10) || today(), baseline: baseline, baseDate: baseDate || '', known: []
      },
      pages: readDetail(d)
    };
  }

  function update(fn) { var c = loadCase(); fn(c); write(c); return c; }

  async function post(part, module) {
    var c = loadCase();
    var body = { id: c.visit.caseId, patientId: c.visit.patientId, visitDate: c.visit.visitDate, part: part };
    body[part] = module;
    return SleApi.save(body);
  }

  /* 上次新建请求没有收到结果（超时、断网）：先查后端是否其实已建好，避免重复建档 */
  async function recover() {
    var v = visit();
    var pid = v.patientId;
    if (pid == null) {
      var p = await SleApi.findByCard(v.name, v.idCard);
      if (!p) return;
      pid = p.id;
    }
    var made = (await SleApi.visits(pid)).filter(function (r) { return v.known.indexOf(r.caseId) < 0; })[0];
    update(function (c) { c.visit.patientId = pid; if (made) c.visit.caseId = made.caseId; });
  }

  /* 提交一个模块。还没有随访记录时，先用基本信息建档，再提交该模块 */
  async function submit(part) {
    var c = loadCase();
    if (!c.visit) throw new Error('请先从患者列表选择患者');
    if (c.visit.caseId == null && c.visit.pending) await recover();
    c = loadCase();
    /* 就诊日期以「访视日期」为准 */
    var visited = c.pages.p06 && c.pages.p06.values.p06_f007;
    if (visited && visited !== c.visit.visitDate) c = update(function (x) { x.visit.visitDate = visited; });

    if (c.visit.caseId == null) {
      c = update(function (x) { x.visit.pending = true; });
      var ids;
      try { ids = await post('jbxx', buildModule('jbxx', c)); }
      catch (e) {
        if (!e.unsure) update(function (x) { delete x.visit.pending; });
        throw e;
      }
      if (ids.id == null) throw new Error('后端没有返回随访记录编号，请联系管理员');
      c = update(function (x) {
        x.visit.caseId = ids.id;
        if (ids.patientId != null) x.visit.patientId = ids.patientId;
        if (ids.researchNo) x.visit.researchNo = ids.researchNo;
        delete x.visit.pending;
      });
      clean('jbxx');
      if (part === 'jbxx') return;
    }
    await post(part, buildModule(part, c));
    clean(part);
  }

  /* 随访不显示「纳入标准」页，访视日期在录入主页改。已有记录时立即提交 */
  async function setVisitDate(date) {
    var before = loadCase();
    update(function (c) {
      var p = c.pages.p06 || (c.pages.p06 = { values: {}, hidden: [], recordIds: [], answered: 0, saved: false });
      if (!p.values.p06_f007) p.answered++;
      p.values.p06_f007 = date;
      p.dirty = true;
      c.visit.visitDate = date;
    });
    if (before.visit.caseId == null) return false;
    try { await submit('jbxx'); } catch (e) { write(before); throw e; }
    return true;
  }

  function clean(part) {
    update(function (c) {
      MODULES[PARTS.indexOf(part)].pages.forEach(function (pid) { if (c.pages[pid]) c.pages[pid].dirty = false; });
    });
  }

  /* ---------- 状态 ---------- */
  /* none 未填写 / doing 填写中 / done 已保存 */
  function pageState(pid, c) {
    var p = (c || loadCase()).pages[pid];
    if (!p) return 'none';
    if (p.saved) return 'done';
    return p.answered > 0 ? 'doing' : 'none';
  }

  function pagesState(pids, rule, c) {
    c = c || loadCase();
    var done = 0, touched = 0;
    pids.forEach(function (pid) {
      var s = pageState(pid, c);
      if (s === 'done') done++;
      if (s !== 'none') touched++;
    });
    if (rule === 'any' ? done > 0 : done === pids.length) return 'done';
    return touched > 0 ? 'doing' : 'none';
  }

  function toast(text, ms) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(function () { el.classList.remove('show'); }, ms || 1500);
  }

  /* 手机返回时会直接恢复旧页面，其内容可能已过期或属于另一条记录，重新加载 */
  window.addEventListener('pageshow', function (e) { if (e.persisted) location.reload(); });

  /* 填写类页面必须先选患者（刷新过期、直接打开网址时没有草稿） */
  if (document.body.hasAttribute('data-need-visit') || document.body.dataset.page) {
    SleApi.doctorId();
    if (!visit()) location.replace(/\/sle-[^/]+\/[^/]*$/.test(location.pathname) ? '../patient-list.html' : './patient-list.html');
  }

  window.SLE = {
    MODULES: MODULES,
    moduleOf: moduleOf,
    visit: visit,
    loadCase: loadCase,
    loadPage: loadPage,
    savePage: savePage,
    confirmLeave: confirmLeave,
    forget: forget,
    startPatient: startPatient,
    startVisit: startVisit,
    openVisit: openVisit,
    fetchVisit: fetchVisit,
    submit: submit,
    setVisitDate: setVisitDate,
    today: today,
    pageState: pageState,
    pagesState: pagesState,
    toast: toast
  };
})();
