/* 目录页（SLE疾病综合评估、中医辨证施治）：按各子页面的保存情况显示状态和进度。
   <a data-pages="p16,p17,..."> 表示这一项包含的原型页面，全部保存后显示「已完成」。 */
(function () {
  if (!window.SLE || !SLE.visit()) return;
  var data = SLE.loadCase();
  var labels = { none: '未填写', doing: '填写中', done: '已完成' };
  var items = document.querySelectorAll('.menu a[data-pages]');
  var done = 0;

  items.forEach(function (a) {
    var state = SLE.pagesState(a.dataset.pages.split(','), 'all', data);
    var badge = a.querySelector('.status');
    badge.textContent = labels[state];
    badge.className = 'status' + (state === 'none' ? '' : ' ' + state);
    if (state === 'done') done++;
  });

  var pct = items.length ? Math.round(done / items.length * 100) : 0;
  var bar = document.getElementById('progressBar');
  var text = document.getElementById('progressText');
  if (bar) bar.style.width = pct + '%';
  if (text) text.textContent = document.body.dataset.progress === 'count' ? '已填写 ' + done + ' 项' : '已完成' + pct + '%';

  var back = document.getElementById('saveBtn');
  if (back) back.addEventListener('click', function () { location.href = back.dataset.next; });
})();
