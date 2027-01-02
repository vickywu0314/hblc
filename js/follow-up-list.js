/* 随访记录：该患者的全部记录。最早一条为基线访问，其余为随诊；可打开、删除、新增。 */
(function () {
  var q = new URLSearchParams(location.search);
  var patient = { patientId: q.get('patientId') || '', name: q.get('name') || '患者', researchNo: q.get('researchNo') || '' };
  var list = document.getElementById('visits');
  var empty = document.getElementById('empty');
  var add = document.getElementById('addVisit');
  var visits = [], busy = false;

  document.getElementById('patientName').textContent = '当前患者：' + patient.name + (patient.researchNo ? ' · ' + patient.researchNo : '');

  function message(text) {
    empty.textContent = text;
    empty.style.display = text ? 'block' : 'none';
  }

  /* 打开、新增、删除同一时间只做一件 */
  async function run(text, fn) {
    if (busy) return;
    busy = true;
    SLE.toast(text, 20000);
    try { await fn(); } catch (e) { SLE.toast(e.message, 3000); }
    busy = false;
  }

  function row(v, baseline) {
    var box = document.createElement('div');
    box.className = 'card visit-card';
    box.innerHTML = '<button class="visit-open"><span><span class="visit-label"></span><span class="visit-date"></span></span><span class="chev">›</span></button><button class="visit-del">删除</button>';
    box.querySelector('.visit-label').textContent = baseline ? '基线访问' : '随诊';
    box.querySelector('.visit-date').textContent = v.date || '未填写日期';
    box.querySelector('.visit-open').addEventListener('click', function () {
      if (busy || !SLE.confirmLeave()) return;
      run('正在加载…', async function () {
        await SLE.openVisit(patient, v.caseId, baseline, visits[visits.length - 1].date);
        location.href = './patient-detail.html';
      });
    });
    box.querySelector('.visit-del').addEventListener('click', function () {
      if (busy || !confirm('确定删除 ' + (v.date || '这条') + ' 的' + (baseline ? '基线访问' : '随诊') + '记录吗？删除后不可恢复。')) return;
      run('正在删除…', async function () {
        await SleApi.removeVisit(v.caseId);
        SLE.forget(v.caseId);
        SLE.toast('已删除');
        await load();
      });
    });
    return box;
  }

  async function load() {
    list.replaceChildren();
    add.disabled = true;
    if (!patient.patientId) { message('请从患者列表进入'); return; }
    message('正在加载…');
    try {
      visits = await SleApi.visits(patient.patientId);
      visits.forEach(function (v, i) { list.appendChild(row(v, i === visits.length - 1)); });
      message(visits.length ? '' : '暂无随访记录，点下方按钮新增');
      add.disabled = false;
    } catch (e) { message(e.message); }
  }

  add.addEventListener('click', function () {
    if (busy || !SLE.confirmLeave()) return;
    run('正在准备…', async function () {
      await SLE.startVisit(patient, visits);
      location.href = './patient-detail.html';
    });
  });

  load();
})();
