/* 新增患者：校验姓名与身份证号格式，建档后进入录入主页。 */
(function () {
  var nameInput = document.getElementById('name');
  var idInput = document.getElementById('idno');
  var nameErr = document.getElementById('nameErr');
  var idErr = document.getElementById('idErr');

  function validId(v) { return /^\d{17}[\dXx]$/.test(v); }

  document.getElementById('createBtn').addEventListener('click', function () {
    var name = nameInput.value.trim();
    var idno = idInput.value.trim();
    var nameOk = name.length > 0;
    var idOk = validId(idno);

    nameInput.classList.toggle('error', !nameOk);
    nameErr.style.display = nameOk ? 'none' : 'block';
    idInput.classList.toggle('error', !idOk);
    idErr.textContent = '身份证号码格式不正确';
    idErr.style.display = idOk ? 'none' : 'block';
    if (!nameOk || !idOk) return;

    var existing = SLE.findPatientByIdno(idno);
    if (existing) {
      idInput.classList.add('error');
      idErr.textContent = '该身份证号已建档（' + existing.name + '），请在患者列表中选择该患者';
      idErr.style.display = 'block';
      return;
    }

    SLE.setCurrent(SLE.addPatient(name, idno).id);
    location.href = './patient-detail.html';
  });
})();
