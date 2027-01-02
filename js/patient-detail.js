/* 录入主页：显示当前患者、各模块完成状态和资料完成度。 */
(function () {
  var visit = SLE.visit();
  if (!visit) return;
  var data = SLE.loadCase();
  var modules = {};
  SLE.MODULES.forEach(function (m) { modules[m.key] = m; });

  document.getElementById('pname').textContent = visit.name;
  document.getElementById('avatar').textContent = visit.name.slice(-1);
  function showMeta() {
    var visit = SLE.visit();
    document.getElementById('pid').textContent = [visit.researchNo, visit.baseline ? '基线访问' : '随诊', visit.visitDate, visit.caseId == null ? '未建档，保存任一模块后建档' : ''].filter(Boolean).join(' · ');
  }
  showMeta();

  /* 随访：基本信息（含纳入标准）、既往病史、治疗史只在初次录入，不再显示；访视日期改在这里填 */
  if (!visit.baseline) {
    document.querySelectorAll('.module[data-part]').forEach(function (link) {
      if (!modules[link.dataset.part].baseOnly) return;
      link.closest('.group').hidden = true;
      link.remove();
    });
    var date = document.getElementById('visitDate');
    document.getElementById('visitDateCard').hidden = false;
    date.value = visit.visitDate;
    date.min = visit.baseDate || '';
    date.max = SLE.today();
    date.addEventListener('change', async function () {
      var wrong = !date.value ? '请选择访视日期' : date.min && date.value < date.min ? '访视日期不能早于基线访问（' + date.min + '）' :
        date.value > date.max ? '访视日期不能晚于今天' : '';
      if (wrong) { date.value = SLE.visit().visitDate; SLE.toast(wrong, 3000); return; }
      date.disabled = true;
      try { if (await SLE.setVisitDate(date.value)) SLE.toast('访视日期已保存'); }
      catch (e) { date.value = SLE.visit().visitDate; SLE.toast(e.message, 3500); }
      date.disabled = false;
      showMeta();
    });
  }

  var links = document.querySelectorAll('.module[data-part]');
  var done = 0;
  links.forEach(function (link) {
    var m = modules[link.dataset.part];
    var state = SLE.pagesState(m.pages, m.rule, data);
    var mark = link.querySelector('.state');
    mark.textContent = state === 'done' ? '✓' : state === 'doing' ? '…' : '○';
    mark.classList.toggle('done', state === 'done');
    if (state === 'done') done++;
  });

  document.getElementById('progressNum').textContent = done + ' / ' + links.length;
  document.getElementById('progressBar').style.width = (links.length ? done / links.length * 100 : 0) + '%';

  document.getElementById('viewCase').addEventListener('click', function () {
    location.href = './case-view.html';
  });
})();
