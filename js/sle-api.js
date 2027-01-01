/* 后端接口：/api/sle/patient/...（系统性红斑狼疮，researchType = 13）。
   页面用同源 /api，由 Nginx（线上）或 Vite（本地）转发到后端。
   医生身份取值顺序：App 的 WenwenClass.getUserId() → 网址 ?doctorId= / ?userId= → 本标签页记住的值。 */
(function () {
  var BASE = '/api/sle/patient/';
  var RESEARCH_TYPE = 13;
  var DOCTOR_KEY = 'sle:doctorId';

  function doctorId() {
    var id = '';
    var app = window.WenwenClass;
    try { if (app && typeof app.getUserId === 'function') id = app.getUserId(); } catch (e) { id = ''; }
    id = String(id == null ? '' : id).trim();
    if (!/^[1-9]\d*$/.test(id)) {
      var q = new URLSearchParams(location.search);
      id = (q.get('doctorId') || q.get('userId') || '').trim();
    }
    var saved = '';
    try { saved = sessionStorage.getItem(DOCTOR_KEY) || ''; } catch (e) { /* 忽略 */ }
    if (!/^[1-9]\d*$/.test(id)) return saved;
    if (id !== saved) {
      try {
        /* 换了医生：清掉上一位医生没提交的内容，避免串到别人名下 */
        if (saved) sessionStorage.removeItem('sle:draft');
        sessionStorage.setItem(DOCTOR_KEY, id);
      } catch (e) { /* 忽略 */ }
    }
    return id;
  }

  function needDoctor() {
    var id = doctorId();
    if (!id) throw new Error('未取得医生身份，请在 App 内打开');
    return Number(id);
  }

  async function request(url, options, ms) {
    var ctl = new AbortController();
    var timer = setTimeout(function () { ctl.abort(); }, ms || 15000);
    var res, body;
    try {
      res = await fetch(url, Object.assign({ credentials: 'include', signal: ctl.signal }, options));
      body = await res.json().catch(function () { return null; });
    } catch (e) {
      var err = new Error(e.name === 'AbortError' ? '请求超时，请稍后重试' : '网络连接失败，请检查网络');
      err.unsure = true; /* 请求可能已经到达后端 */
      throw err;
    } finally { clearTimeout(timer); }
    if (!res.ok || !body) {
      var bad = new Error('服务器出错（' + res.status + '），请稍后重试');
      bad.unsure = res.status >= 500 || !body;
      throw bad;
    }
    if (body.success === false) throw new Error(body.message || '操作失败，请稍后重试');
    return body;
  }

  var AJAX = { 'X-Requested-With': 'XMLHttpRequest' };

  function get(path, params) {
    return request(BASE + path + '?' + new URLSearchParams(params), { headers: AJAX });
  }

  /* 地区、药品等字典：后端用 POST，参数放在网址里 */
  function postQuery(path, params) {
    return request(BASE + path + '?' + new URLSearchParams(params), { method: 'POST', headers: AJAX });
  }

  function rows(result) { return Array.isArray(result.data) ? result.data : []; }

  window.SleApi = {
    RESEARCH_TYPE: RESEARCH_TYPE,
    doctorId: doctorId,
    needDoctor: needDoctor,

    /* → { rows, totalPages } */
    async patients(keyword, pageNo) {
      var r = await get('list', { pageNo: pageNo, pageSize: 20, doctorId: needDoctor(), keyword: keyword, researchType: RESEARCH_TYPE });
      return { rows: rows(r), totalPages: r.totalPages || 1 };
    },
    /* 查重：已建档返回 { id, name, researchNo }，没有返回 null */
    async findByCard(name, cardno) {
      var r = await get('get/cardno', { name: name, cardno: cardno, doctorId: needDoctor() });
      return r.data && r.data.id != null ? r.data : null;
    },
    /* 该患者的全部随访，最新的在前 */
    async visits(patientId) {
      var all = [], page = 1, r;
      do {
        r = await get('followup/list', { pageNo: page, pageSize: 50, doctorId: needDoctor(), patientId: patientId, researchType: RESEARCH_TYPE });
        all = all.concat(rows(r));
      } while (rows(r).length && page++ < (r.totalPages || 1));
      return all.map(function (v) {
        return { caseId: v.caseId != null ? v.caseId : v.id, date: String(v.visitDate || v.followUpDate || '').slice(0, 10) };
      }).sort(function (a, b) { return b.date.localeCompare(a.date) || b.caseId - a.caseId; });
    },
    async detail(patientId, caseId, parts) {
      var r = await get('case/detail', { patientId: patientId, doctorId: needDoctor(), caseId: caseId, parts: parts.join(',') });
      if (!r.data) throw new Error('没有找到这条随访记录');
      return r.data;
    },
    async save(body) {
      var r = await request(BASE + 'case/add', {
        method: 'POST',
        headers: Object.assign({ 'Content-Type': 'application/json' }, AJAX),
        body: JSON.stringify(Object.assign({ doctorId: needDoctor(), researchType: RESEARCH_TYPE, page: 1 }, body))
      }, 20000);
      return r.data || {};
    },
    async removeVisit(caseId) {
      var r = await get('del/followuphistory', { id: caseId });
      if (r.data === false) throw new Error('删除失败，请稍后重试');
    },
    /* 药名联想：drugType 1 西药 / 2 中成药；kw 可以是汉字或拼音首字母 */
    async drugs(drugType, kw) {
      var r = await postQuery('xyzcy/dict', { drugType: drugType, searchType: 1, kw: kw, doctorId: needDoctor(), researchType: RESEARCH_TYPE });
      var out = [];
      Object.keys(r.data || {}).forEach(function (k) {
        r.data[k].forEach(function (n) { n = n.trim(); if (n && out.indexOf(n) < 0) out.push(n); });
      });
      return out;
    },
    /* 上传图片，返回图片地址 */
    async upload(file) {
      var fd = new FormData();
      fd.append('file', file, file.name || 'image.jpg');
      var r;
      try { r = await request('/api/upload/image', { method: 'POST', body: fd }, 60000); }
      catch (e) { throw new Error('图片上传失败，请稍后重试'); }
      var d = r.data || r;
      var url = typeof d === 'string' ? d : d.url || d.path || d.imageUrl || d.fileUrl || '';
      if (!url) throw new Error('图片上传失败：没有返回图片地址');
      return url;
    }
  };
})();
