/* 患者列表：示例患者 + 本次新增的患者；按姓名搜索；点击进入该患者的录入主页。 */
(function () {
  var list = document.getElementById('patientList');
  var empty = document.getElementById('empty');
  var search = document.getElementById('search');

  function card(p) {
    var btn = document.createElement('button');
    btn.className = 'card patient-row';
    btn.dataset.name = p.name;
    btn.innerHTML = '<div class="rowtop"><div class="name"></div><div class="chev">›</div></div>' +
      '<div class="meta"><span class="last"></span><span class="visits"></span></div><div class="owner"></div>';
    btn.querySelector('.name').textContent = p.name;
    btn.querySelector('.last').textContent = '上次新增记录时间：' + p.lastDate;
    btn.querySelector('.visits').textContent = '已随访' + p.visits + '次';
    btn.querySelector('.owner').textContent = p.owner;
    btn.addEventListener('click', function () {
      SLE.setCurrent(p.id);
      location.href = './patient-detail.html';
    });
    return btn;
  }

  SLE.patients().forEach(function (p) { list.appendChild(card(p)); });

  search.addEventListener('input', function () {
    var q = search.value.trim();
    var shown = 0;
    list.querySelectorAll('.patient-row').forEach(function (row) {
      var show = !q || row.dataset.name.indexOf(q) > -1;
      row.style.display = show ? '' : 'none';
      if (show) shown++;
    });
    empty.style.display = shown ? 'none' : 'block';
  });

  document.getElementById('addPatient').addEventListener('click', function () {
    location.href = './patient-add.html';
  });
})();
