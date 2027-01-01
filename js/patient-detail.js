/* 录入主页：显示当前患者、各模块完成状态和资料完成度。 */
(function () {
  var visit = SLE.visit();
  if (!visit) return;
  var data = SLE.loadCase();
  var modules = {};
  SLE.MODULES.forEach(function (m) { modules[m.key] = m; });

  document.getElementById('pname').textContent = visit.name;
  document.getElementById('avatar').textContent = visit.name.slice(-1);
  document.getElementById('pid').textContent = [visit.researchNo, visit.baseline ? '基线访问' : '随诊', visit.visitDate, visit.caseId == null ? '未建档，保存任一模块后建档' : ''].filter(Boolean).join(' · ');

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
