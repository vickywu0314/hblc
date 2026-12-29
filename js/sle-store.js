/* 系统性红斑狼疮 H5：静态演示用的本地数据层。
   所有数据只放在 sessionStorage（关闭标签页即清除），未接后端接口。
   接后端时把这里的 read / write 换成接口调用即可，页面脚本只依赖 window.SLE。 */
(function () {
  var NS = 'sle:';

  function read(key, fallback) {
    try {
      var raw = sessionStorage.getItem(NS + key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function write(key, value) {
    try {
      sessionStorage.setItem(NS + key, JSON.stringify(value));
    } catch (e) { /* 隐私模式等场景下静默失败 */ }
  }

  /* 主页的 11 个模块。pages 为该模块包含的原型页面 ID（对应 docs/prototype/screens.json）。
     rule: all = 全部页面保存后算完成；any = 任意一页保存即算完成（辨证施治按实际证型填写）。 */
  var MODULES = [
    { key: 'jbxx', name: '基本信息', pages: ['p05', 'p06'], rule: 'all' },
    { key: 'jwbs', name: '既往病史及合并症', pages: ['p07', 'p08'], rule: 'all' },
    { key: 'zls', name: 'SLE治疗史', pages: ['p09'], rule: 'all' },
    { key: 'zhpg', name: 'SLE疾病综合评估', pages: ['p11', 'p12', 'p13', 'p14', 'p15', 'p16', 'p17', 'p18', 'p19', 'p20', 'p21', 'p22', 'p23', 'p24', 'p25'], rule: 'all' },
    { key: 'zysm', name: '中医舌脉', pages: ['p26'], rule: 'all' },
    { key: 'bzsz', name: '中医辨证施治', pages: ['p28', 'p29', 'p30', 'p31', 'p32', 'p33', 'p34', 'p35', 'p36'], rule: 'any' },
    { key: 'zcy', name: '中成药用药记录', pages: ['p37'], rule: 'all' },
    { key: 'xy', name: '西药', pages: ['p38'], rule: 'all' },
    { key: 'jy', name: '检验', pages: ['p39', 'p40', 'p41', 'p42', 'p43', 'p44', 'p45', 'p46', 'p47', 'p48', 'p49', 'p50', 'p51'], rule: 'all' },
    { key: 'fzjc', name: '辅助检查', pages: ['p52', 'p53', 'p54'], rule: 'all' },
    { key: 'blsj', name: '不良事件', pages: ['p55'], rule: 'all' }
  ];

  /* 演示用示例患者（非真实数据） */
  var DEMO_PATIENTS = [
    { id: 'demo-1', name: '张三', lastDate: '2020-11-04', visits: 5, owner: '录入医生：王五' },
    { id: 'demo-2', name: '李一', lastDate: '2020-11-04', visits: 5, owner: '科室患者' },
    { id: 'demo-3', name: '李二', lastDate: '2020-11-04', visits: 5, owner: '录入医生：王五' },
    { id: 'demo-4', name: '李三', lastDate: '2020-11-04', visits: 5, owner: '录入医生：王五' }
  ];

  function patients() {
    return read('patients', []).concat(DEMO_PATIENTS);
  }

  function addPatient(name, idno) {
    var added = read('patients', []);
    var today = new Date();
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    var patient = {
      id: 'new-' + Date.now(),
      name: name,
      idno: idno,
      lastDate: today.getFullYear() + '-' + pad(today.getMonth() + 1) + '-' + pad(today.getDate()),
      visits: 0,
      owner: '录入医生：本人'
    };
    added.unshift(patient);
    write('patients', added);
    return patient;
  }

  function findPatient(id) {
    var list = patients();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function findPatientByIdno(idno) {
    var list = patients();
    for (var i = 0; i < list.length; i++) if (list[i].idno && list[i].idno.toUpperCase() === idno.toUpperCase()) return list[i];
    return null;
  }

  function setCurrent(id) { write('current', id); }

  function current() {
    return findPatient(read('current', '')) || DEMO_PATIENTS[0];
  }

  function caseKey() { return 'case:' + current().id; }

  function loadCase() { return read(caseKey(), { pages: {} }); }

  function loadPage(pid) { return loadCase().pages[pid] || null; }

  function savePage(pid, pageData) {
    var c = loadCase();
    c.pages[pid] = pageData;
    write(caseKey(), c);
  }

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

  function toast(text) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(function () { el.classList.remove('show'); }, 1500);
  }

  window.SLE = {
    MODULES: MODULES,
    patients: patients,
    addPatient: addPatient,
    findPatient: findPatient,
    findPatientByIdno: findPatientByIdno,
    setCurrent: setCurrent,
    current: current,
    loadCase: loadCase,
    loadPage: loadPage,
    savePage: savePage,
    pageState: pageState,
    pagesState: pagesState,
    toast: toast
  };
})();
