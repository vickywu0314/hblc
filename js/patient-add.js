/* 新增患者：校验 → 查重 → 进入录入主页。真正建档在第一次点「保存」时完成。 */
(function () {
  var nameInput = document.getElementById('name');
  var idInput = document.getElementById('idno');
  var nameErr = document.getElementById('nameErr');
  var idErr = document.getElementById('idErr');
  var btn = document.getElementById('createBtn');

  function validId(v) { return /^\d{17}[\dX]$/.test(v); }

  function showIdError(text) {
    idInput.classList.toggle('error', !!text);
    idErr.textContent = text;
    idErr.style.display = text ? 'block' : 'none';
  }

  btn.addEventListener('click', async function () {
    var name = nameInput.value.trim();
    var idno = idInput.value.trim().toUpperCase();
    nameInput.classList.toggle('error', !name);
    nameErr.style.display = name ? 'none' : 'block';
    showIdError(validId(idno) ? '' : '身份证号码格式不正确');
    if (!name || !validId(idno)) return;

    btn.disabled = true;
    btn.textContent = '正在查询…';
    try {
      var old = await SleApi.findByCard(name, idno);
      if (old) {
        if (confirm('患者「' + (old.name || name) + '」已建档' + (old.researchNo ? '（研究编号 ' + old.researchNo + '）' : '') + '，不能重复新增。是否去该患者的随访记录里新增随访？')) {
          location.href = './follow-up-list.html?' + new URLSearchParams({ patientId: old.id, name: old.name || name, researchNo: old.researchNo || '' });
        } else showIdError('该患者已建档');
      } else if (SLE.confirmLeave()) {
        SLE.startPatient(name, idno);
        location.href = './patient-detail.html';
      }
    } catch (e) {
      SLE.toast(e.message, 3000);
    }
    btn.disabled = false;
    btn.textContent = '提交';
  });
})();
