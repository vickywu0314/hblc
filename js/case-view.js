/* 查看随诊病例：按模块列出当前患者已录入的内容。
   「导出病历」暂用浏览器打印（可另存为 PDF），正式的导出格式与 App 接口待定。 */
(function () {
  var patient = SLE.current();
  var data = SLE.loadCase();
  var body = document.getElementById('cvBody');
  var shown = 0;

  document.getElementById('cvName').textContent = patient.name;
  document.getElementById('cvMeta').textContent = '已随访' + patient.visits + '次 · ' + patient.owner;

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  SLE.MODULES.forEach(function (m) {
    var pages = m.pages.filter(function (pid) {
      var p = data.pages[pid];
      return p && p.summary && p.summary.length;
    });
    if (!pages.length) return;
    shown++;

    var sec = el('section', 'card cv-sec');
    sec.appendChild(el('h2', '', m.name));
    var lastTitle = m.name;
    pages.forEach(function (pid) {
      var p = data.pages[pid];
      if (p.title !== lastTitle) sec.appendChild(el('div', 'cv-sub', p.title));
      lastTitle = p.title;
      p.summary.forEach(function (row) {
        if (row.h) { sec.appendChild(el('div', 'cv-sub', row.h)); return; }
        var line = el('div', 'cv-row');
        line.appendChild(el('span', 'k', row.label));
        line.appendChild(el('span', 'v', row.value));
        sec.appendChild(line);
      });
    });
    body.appendChild(sec);
  });

  document.getElementById('cvEmpty').hidden = shown > 0;
  document.getElementById('exportBtn').addEventListener('click', function () {
    if (!shown) { SLE.toast('暂无可导出的资料'); return; }
    window.print();
  });
})();
