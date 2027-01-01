/* 患者列表：按姓名搜索、分页加载；点击进入该患者的随访记录。 */
(function () {
  var list = document.getElementById('patientList');
  var empty = document.getElementById('empty');
  var more = document.getElementById('more');
  var search = document.getElementById('search');
  var page = 1, ask = 0, timer;

  function card(p) {
    var btn = document.createElement('button');
    btn.className = 'card patient-row';
    btn.innerHTML = '<div class="rowtop"><div class="name"></div><div class="chev">›</div></div>' +
      '<div class="meta"><span class="last"></span><span class="visits"></span></div><div class="owner"></div>';
    btn.querySelector('.name').textContent = p.name || '未命名患者';
    btn.querySelector('.last').textContent = p.lastFollowUpDate ? '上次随访日期：' + String(p.lastFollowUpDate).slice(0, 10) : '暂无随访记录';
    btn.querySelector('.visits').textContent = '已随访' + (p.followUpCount || 0) + '次';
    btn.querySelector('.owner').textContent = p.owner || '';
    btn.addEventListener('click', function () {
      location.href = './follow-up-list.html?' + new URLSearchParams({ patientId: p.patientId != null ? p.patientId : p.id, name: p.name || '', researchNo: p.researchNo || '' });
    });
    return btn;
  }

  function message(text, retry) {
    empty.textContent = text;
    empty.style.display = text ? 'block' : 'none';
    if (!retry) return;
    var b = document.createElement('button');
    b.className = 'retry';
    b.textContent = '重新加载';
    b.addEventListener('click', function () { load(1); });
    empty.appendChild(b);
  }

  async function load(n) {
    var mine = ++ask, kw = search.value.trim();
    more.hidden = true;
    if (n === 1) { list.replaceChildren(); message('正在加载…'); }
    try {
      var r = await SleApi.patients(kw, n);
      if (mine !== ask) return;
      page = n;
      r.rows.forEach(function (p) { list.appendChild(card(p)); });
      more.hidden = n >= r.totalPages;
      message(list.children.length ? '' : kw ? '没有找到匹配的患者' : '暂无患者，点下方按钮新增');
    } catch (e) {
      if (mine !== ask) return;
      if (n === 1) message(e.message, !!SleApi.doctorId());
      else { more.hidden = false; SLE.toast(e.message, 3000); }
    }
  }

  search.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(function () { load(1); }, 300); });
  more.addEventListener('click', function () { load(page + 1); });
  document.getElementById('addPatient').addEventListener('click', function () { location.href = './patient-add.html'; });
  load(1);
})();
