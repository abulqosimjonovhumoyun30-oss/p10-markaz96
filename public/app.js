let appState = null;
let activeTab = 'home';
let selectedStudentId = 'STU-001';
let teacherFilter = 'ALL';

const TAB_URLS = {
  home: 'markaz96://p10.oquv-markazi.uz/bosh-sahifa',
  enroll: 'markaz96://p10.oquv-markazi.uz/kursga-yozilish',
  student: 'markaz96://p10.oquv-markazi.uz/oquvchi-kabineti',
  admin: 'markaz96://p10.oquv-markazi.uz/administrator',
  teacher: 'markaz96://p10.oquv-markazi.uz/oqituvchi-paneli'
};

async function api(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  });
  const data = await res.json();
  if (data.state) {
    appState = data.state;
  }
  return data;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function asciiProgressBar(enrolled, capacity) {
  const filled = '█'.repeat(Math.min(enrolled, capacity));
  const empty = '░'.repeat(Math.max(0, capacity - enrolled));
  return `[${filled}${empty}] ${enrolled}/${capacity} band`;
}

function showModal({ type = 'info', title, heading, message, suggestion = '' }) {
  const backdrop = document.getElementById('retroModalBackdrop');
  const titleBar = document.getElementById('modalTitleBar');
  const titleText = document.getElementById('modalTitleText');
  const icon = document.getElementById('modalIcon');
  const headingEl = document.getElementById('modalHeading');
  const msgEl = document.getElementById('modalMessage');
  const sugEl = document.getElementById('modalSuggestion');

  titleBar.classList.remove('is-error', 'is-success');
  if (type === 'error') {
    titleBar.classList.add('is-error');
    icon.textContent = '⛔';
  } else if (type === 'success') {
    titleBar.classList.add('is-success');
    icon.textContent = '✅';
  } else {
    icon.textContent = 'ℹ️';
  }

  titleText.textContent = title;
  headingEl.textContent = heading;
  msgEl.textContent = message;
  if (suggestion) {
    sugEl.textContent = `Tavsiya: ${suggestion}`;
    sugEl.style.display = 'block';
  } else {
    sugEl.style.display = 'none';
  }

  backdrop.classList.remove('hidden');
}

function closeModal() {
  document.getElementById('retroModalBackdrop').classList.add('hidden');
}

function switchTab(tabName) {
  activeTab = tabName;
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    const isMatch = btn.dataset.tab === tabName;
    btn.classList.toggle('active', isMatch);
    btn.setAttribute('aria-selected', String(isMatch));
  });
  document.querySelectorAll('.tab-panel').forEach((panel) => {
    panel.classList.toggle('active', panel.id === `tab-${tabName}`);
  });
  document.getElementById('addressBar').textContent = TAB_URLS[tabName] || TAB_URLS.home;
}

function updateStatusAndTicker() {
  if (!appState) return;
  const am = appState.groups.find((g) => g.id === 'GRP-AM');
  const pm = appState.groups.find((g) => g.id === 'GRP-PM');
  const pending = appState.requests.filter((r) => r.status === 'KUTILMOQDA').length;

  document.getElementById('liveTicker').textContent =
    `KURS: ${appState.courses[0].code} (${appState.courses[0].title})  |  ` +
    `ERTALABKI (${am.code}): ${am.enrolledCount}/${am.capacity} band (${am.freeSeats} bo‘sh)  |  ` +
    `KECHKI (${pm.code}): ${pm.enrolledCount}/${pm.capacity} band (${pm.freeSeats} bo‘sh)  |  ` +
    `KUTILAYOTGAN ARIZALAR: ${pending} ta`;

  document.getElementById('statusCounts').textContent =
    `${am.code}: ${am.enrolledCount}/${am.capacity} (${am.freeSeats} bo‘sh) | ${pm.code}: ${pm.enrolledCount}/${pm.capacity} (${pm.freeSeats} bo‘sh)`;

  document.getElementById('crtSummary').innerHTML =
    `&gt; KURS: ${escapeHtml(appState.courses[0].code)} (FAOL)<br>` +
    `&gt; ERTALABKI (${am.code}): ${am.freeSeats} BO‘SH O‘RIN<br>` +
    `&gt; KECHKI (${pm.code}): ${pm.freeSeats} BO‘SH O‘RIN<br>` +
    `&gt; FAOL O‘QUVCHILAR: ${appState.students.length} NAFAR<br>` +
    `&gt; AUDIT YOZUVLARI: ${appState.auditLog.length} TA [OK]`;
}

function renderHome() {
  const course = appState.courses[0];
  document.getElementById('homeCourseInfo').innerHTML = `
    <div>
      <strong>${escapeHtml(course.code)} · ${escapeHtml(course.title)}</strong><br/>
      <span class="hint-text">Davomiyligi: ${course.durationWeeks} hafta · Kunlar: ${escapeHtml(course.days)} · Darajalar: ${escapeHtml(course.levels.join(', '))}</span>
    </div>
    <span class="status-pill pill-ok">1 KURS · 2 GURUH · ${escapeHtml(course.fee)}</span>
  `;

  const grid = document.getElementById('homeGroupsGrid');
  grid.innerHTML = appState.groups
    .map((g) => {
      const seatClass = g.freeSeats > 0 ? 'seat-ok' : 'seat-full';
      const seatLabel = g.freeSeats > 0 ? `${g.freeSeats} ta bo‘sh o‘rin` : 'TO‘LGAN (0 bo‘sh)';
      return `
        <article class="group-card">
          <div class="group-card-head">
            <span class="group-code-tag">${escapeHtml(g.code)} · ${escapeHtml(g.name)}</span>
            <span class="seat-badge ${seatClass}">${seatLabel}</span>
          </div>
          <table class="kv-table">
            <tr><td><strong>Dars vaqti:</strong></td><td>${escapeHtml(g.timeSlot)} (${escapeHtml(g.days)})</td></tr>
            <tr><td><strong>O‘qituvchi:</strong></td><td>${escapeHtml(g.teacher?.name || '')}</td></tr>
            <tr><td><strong>Xona / Daraja:</strong></td><td>${escapeHtml(g.room)} · ${escapeHtml(g.level)}</td></tr>
            <tr><td><strong>Sig‘im holati:</strong></td><td>${g.enrolledCount} / ${g.capacity} o‘quvchi</td></tr>
          </table>
          <div class="ascii-bar ${g.freeSeats === 0 ? 'is-full' : ''}">
            ${asciiProgressBar(g.enrolledCount, g.capacity)}
          </div>
        </article>
      `;
    })
    .join('');
}

function renderEnroll() {
  const courseSel = document.getElementById('inpCourse');
  courseSel.innerHTML = appState.courses
    .map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.code)} — ${escapeHtml(c.title)}</option>`)
    .join('');

  const preview = document.getElementById('enrollShiftPreview');
  preview.innerHTML = appState.groups
    .map(
      (g) => `
      <div class="group-card">
        <div class="group-card-head">
          <strong>${escapeHtml(g.name)} (${escapeHtml(g.code)})</strong>
          <span class="seat-badge ${g.freeSeats > 0 ? 'seat-ok' : 'seat-full'}">
            ${g.freeSeats > 0 ? `${g.freeSeats} bo‘sh o‘rin` : 'TO‘LGAN (0)'}
          </span>
        </div>
        <div class="hint-text">
          Vaqt: ${escapeHtml(g.timeSlot)} · Xona: ${escapeHtml(g.room)} · O‘qituvchi: ${escapeHtml(g.teacher?.name || '')}
        </div>
      </div>
    `
    )
    .join('');
}

function renderStudentCabinet() {
  const select = document.getElementById('selectStudentCabinet');
  if (!appState.students.some((s) => s.id === selectedStudentId)) {
    selectedStudentId = appState.students[0]?.id || '';
  }

  select.innerHTML = appState.students
    .map(
      (s) =>
        `<option value="${escapeHtml(s.id)}" ${s.id === selectedStudentId ? 'selected' : ''}>` +
        `${escapeHtml(s.fullName)} (${escapeHtml(s.groupCode)} · ${escapeHtml(s.groupName)})` +
        `</option>`
    )
    .join('');

  const student = appState.students.find((s) => s.id === selectedStudentId);
  const container = document.getElementById('studentCabinetContent');
  if (!student) {
    container.innerHTML = '<p>Faol o‘quvchilar topilmadi.</p>';
    return;
  }

  const otherGroups = appState.groups.filter((g) => g.id !== student.groupId);
  const currentGroup = appState.groups.find((g) => g.id === student.groupId);

  container.innerHTML = `
    <div class="cabinet-card">
      <h3 class="panel-subtitle">🎓 Amaldagi Guruh va Dars Jadvali</h3>
      <table class="kv-table" style="margin-bottom:10px;">
        <tr><td><strong>O‘quvchi ID / F.I.Sh.:</strong></td><td><code>${escapeHtml(student.id)}</code> · <strong>${escapeHtml(student.fullName)}</strong></td></tr>
        <tr><td><strong>Telefon:</strong></td><td>${escapeHtml(student.phone)}</td></tr>
        <tr><td><strong>Kurs / Daraja:</strong></td><td>${escapeHtml(student.courseTitle)} (${escapeHtml(student.level)})</td></tr>
        <tr><td><strong>Amaldagi guruh:</strong></td><td><span class="group-code-tag">${escapeHtml(student.groupCode)}</span> <strong>${escapeHtml(student.groupName)}</strong></td></tr>
        <tr><td><strong>Xona va Vaqt:</strong></td><td>${escapeHtml(student.room)} · ${escapeHtml(student.timeSlot)} (${escapeHtml(student.days)})</td></tr>
        <tr><td><strong>O‘qituvchi:</strong></td><td>${escapeHtml(student.teacherName)}</td></tr>
        <tr><td><strong>Guruhdagi o‘rinlar:</strong></td><td>${currentGroup ? `${currentGroup.enrolledCount}/${currentGroup.capacity} band (${currentGroup.freeSeats} bo‘sh)` : '-'}</td></tr>
      </table>

      <h3 class="panel-subtitle">📅 Kelgusi darslar jadvali</h3>
      <table class="retro-table">
        <thead>
          <tr><th>Sana</th><th>Vaqt</th><th>Xona</th><th>Mavzu</th></tr>
        </thead>
        <tbody>
          ${(student.nextLessons || [])
            .map(
              (l) => `
              <tr>
                <td>${escapeHtml(l.date)}</td>
                <td>${escapeHtml(l.time)}</td>
                <td>${escapeHtml(l.room)}</td>
                <td>${escapeHtml(l.topic)}</td>
              </tr>`
            )
            .join('')}
        </tbody>
      </table>
    </div>

    <div class="cabinet-card">
      <h3 class="panel-subtitle">🔄 Guruhni Almashtirish (Namoyish Ssenariysi)</h3>
      <p class="hint-text" style="margin-top:0;">
        Ertalabki guruhdan Kechki guruhga (yoki aksincha) o‘tishda eski guruhda o‘rin bo‘shaydi,
        yangisida o‘rin band bo‘ladi va har ikkala o‘qituvchining ro‘yxati yangilanadi.
      </p>
      <div class="form-row" style="margin-bottom:10px;">
        <label for="selectTargetGroup"><strong>Yangi guruhni tanlang:</strong></label>
        <select id="selectTargetGroup">
          ${otherGroups
            .map(
              (g) =>
                `<option value="${escapeHtml(g.id)}">` +
                `${escapeHtml(g.name)} (${escapeHtml(g.code)}) — ${escapeHtml(g.timeSlot)} · ${
                  g.freeSeats > 0 ? `${g.freeSeats} ta bo‘sh o‘rin` : '0 bo‘sh o‘rin (TO‘LGAN)'
                }` +
                `</option>`
            )
            .join('')}
        </select>
      </div>
      <button class="btn-retro btn-primary" id="btnStudentTransfer" type="button">
        🔄 Tanlangan guruhga o‘tish
      </button>

      <div style="margin-top:14px;">
        <h3 class="panel-subtitle">📊 Ikkala guruhdagi joriy holat</h3>
        ${appState.groups
          .map(
            (g) => `
            <div class="ascii-bar ${g.freeSeats === 0 ? 'is-full' : ''}" style="margin:6px 0;">
              ${escapeHtml(g.code)} (${escapeHtml(g.name)}): ${asciiProgressBar(g.enrolledCount, g.capacity)} · ${g.freeSeats} bo‘sh
            </div>`
          )
          .join('')}
      </div>
    </div>
  `;

  document.getElementById('btnStudentTransfer')?.addEventListener('click', async () => {
    const targetGroupId = document.getElementById('selectTargetGroup').value;
    const res = await api('/api/transfer', {
      method: 'POST',
      body: JSON.stringify({ studentId: student.id, targetGroupId, actor: 'O‘QUVCHI' })
    });
    renderAll();
    if (res.ok) {
      showModal({
        type: 'success',
        title: 'GURUH ALMASHTIRILDI (QABUL)',
        heading: 'Guruh muvaffaqiyatli o‘zgartirildi!',
        message: res.message,
        suggestion: 'Endi "05 · O‘qituvchi paneli" bo‘limida ikkala o‘qituvchining yangilangan ro‘yxatini ko‘rishingiz mumkin.'
      });
    } else {
      showModal({
        type: 'error',
        title: 'XATOLIK / RAD ETILDI (B02)',
        heading: 'Guruhga o‘tish rad etildi!',
        message: res.reason,
        suggestion: res.suggestion || ''
      });
    }
  });
}

function renderAdmin() {
  const reqDiv = document.getElementById('adminRequestsTable');
  if (appState.requests.length === 0) {
    reqDiv.innerHTML = '<p>Arizalar mavjud emas.</p>';
  } else {
    reqDiv.innerHTML = `
      <table class="retro-table">
        <thead>
          <tr>
            <th>ID</th>
            <th>F.I.Sh. / Telefon</th>
            <th>Daraja / Smena</th>
            <th>Holat</th>
            <th>Amal</th>
          </tr>
        </thead>
        <tbody>
          ${appState.requests
            .map((r) => {
              const pillClass =
                r.status === 'TASDIQLANDI' ? 'pill-ok' : r.status === 'RAD_ETILDI' ? 'pill-bad' : 'pill-wait';
              const actionHtml =
                r.status === 'KUTILMOQDA'
                  ? `
                    <div style="display:flex;flex-direction:column;gap:4px;">
                      <select class="admin-group-select" data-req="${escapeHtml(r.id)}">
                        ${appState.groups
                          .map(
                            (g) =>
                              `<option value="${escapeHtml(g.id)}" ${
                                g.shift === r.preferredShift ? 'selected' : ''
                              }>${escapeHtml(g.code)} (${g.freeSeats} bo‘sh)</option>`
                          )
                          .join('')}
                      </select>
                      <div style="display:flex;gap:4px;">
                        <button class="btn-retro btn-sm btn-accept btn-admin-approve" data-req="${escapeHtml(r.id)}" type="button">✔ Biriktir</button>
                        <button class="btn-retro btn-sm btn-reject btn-admin-reject" data-req="${escapeHtml(r.id)}" type="button">✕ Rad et</button>
                      </div>
                    </div>`
                  : `<span class="hint-text">${escapeHtml(r.reason)}</span>`;

              return `
                <tr>
                  <td><code>${escapeHtml(r.id)}</code></td>
                  <td><strong>${escapeHtml(r.fullName)}</strong><br/><span class="hint-text">${escapeHtml(r.phone)}</span></td>
                  <td>${escapeHtml(r.level)}<br/><span class="hint-text">${escapeHtml(r.preferredShift)}</span></td>
                  <td><span class="status-pill ${pillClass}">${escapeHtml(r.status)}</span></td>
                  <td>${actionHtml}</td>
                </tr>`;
            })
            .join('')}
        </tbody>
      </table>
    `;
  }

  document.querySelectorAll('.btn-admin-approve').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const requestId = btn.dataset.req;
      const selectEl = document.querySelector(`.admin-group-select[data-req="${requestId}"]`);
      const res = await api('/api/admin/process-request', {
        method: 'POST',
        body: JSON.stringify({ requestId, action: 'APPROVE', groupId: selectEl.value })
      });
      renderAll();
      if (res.ok) {
        showModal({
          type: 'success',
          title: 'ADMINISTRATOR · QABUL',
          heading: 'O‘quvchi guruhga biriktirildi!',
          message: res.message
        });
      } else {
        showModal({
          type: 'error',
          title: 'ADMINISTRATOR · RAD ETILDI',
          heading: 'Biriktirish imkonsiz!',
          message: res.reason,
          suggestion: res.suggestion || ''
        });
      }
    });
  });

  document.querySelectorAll('.btn-admin-reject').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const requestId = btn.dataset.req;
      const res = await api('/api/admin/process-request', {
        method: 'POST',
        body: JSON.stringify({
          requestId,
          action: 'REJECT',
          rejectReason: 'Administrator tekshiruvi natijasida rad etildi'
        })
      });
      renderAll();
      showModal({
        type: 'info',
        title: 'ARIZA RAD ETILDI',
        heading: 'Ariza rad etildi',
        message: res.message
      });
    });
  });

  const monitorDiv = document.getElementById('adminGroupsMonitor');
  monitorDiv.innerHTML = appState.groups
    .map((g) => {
      const other = appState.groups.find((og) => og.id !== g.id);
      return `
        <div class="group-card" style="margin-bottom:8px;">
          <div class="group-card-head">
            <span><strong>${escapeHtml(g.code)} · ${escapeHtml(g.name)}</strong> (${escapeHtml(g.teacher?.name || '')})</span>
            <span class="seat-badge ${g.freeSeats > 0 ? 'seat-ok' : 'seat-full'}">${g.enrolledCount}/${g.capacity} band · ${g.freeSeats} bo‘sh</span>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            ${g.members
              .map(
                (m) => `
                <button class="btn-retro btn-sm btn-quick-move" data-stu="${escapeHtml(m.id)}" data-target="${escapeHtml(other.id)}" type="button" title="${escapeHtml(other.name)} ga o'tkazish">
                  ${escapeHtml(m.fullName)} → ${escapeHtml(other.code)}
                </button>`
              )
              .join('')}
          </div>
        </div>
      `;
    })
    .join('');

  document.querySelectorAll('.btn-quick-move').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const res = await api('/api/transfer', {
        method: 'POST',
        body: JSON.stringify({
          studentId: btn.dataset.stu,
          targetGroupId: btn.dataset.target,
          actor: 'ADMIN'
        })
      });
      renderAll();
      if (res.ok) {
        showModal({
          type: 'success',
          title: 'ADMIN · GURUH O‘ZGARTIRILDI',
          heading: 'Ko‘chirish muvaffaqiyatli bajarildi!',
          message: res.message
        });
      } else {
        showModal({
          type: 'error',
          title: 'ADMIN · RAD ETILDI (B02)',
          heading: 'Guruhda bo‘sh o‘rin yo‘q!',
          message: res.reason,
          suggestion: res.suggestion || ''
        });
      }
    });
  });

  const logDiv = document.getElementById('adminAuditLog');
  logDiv.innerHTML = appState.auditLog
    .map((entry) => {
      const isReject = entry.action.includes('RAD');
      return `
        <div class="log-entry ${isReject ? 'is-reject' : ''}">
          [${escapeHtml(entry.id)}] [${escapeHtml(entry.actor)}] <strong>${escapeHtml(entry.action)}</strong><br/>
          ${escapeHtml(entry.details)}
        </div>
      `;
    })
    .join('');
}

function renderTeacher() {
  const boards = document.getElementById('teacherBoards');
  const visibleGroups =
    teacherFilter === 'ALL'
      ? appState.groups
      : appState.groups.filter((g) => g.teacherId === teacherFilter);

  boards.classList.toggle('single-col', teacherFilter !== 'ALL');
  const today = '2026-12-16';

  boards.innerHTML = visibleGroups
    .map((g) => {
      return `
        <article class="teacher-card">
          <div class="group-card-head">
            <div>
              <strong>👨‍🏫 ${escapeHtml(g.teacher?.name || '')}</strong><br/>
              <span class="hint-text">${escapeHtml(g.code)} · ${escapeHtml(g.name)} (${escapeHtml(g.timeSlot)}, ${escapeHtml(g.room)})</span>
            </div>
            <span class="seat-badge ${g.freeSeats > 0 ? 'seat-ok' : 'seat-full'}">
              ${g.enrolledCount}/${g.capacity} o‘quvchi (${g.freeSeats} bo‘sh)
            </span>
          </div>

          <table class="retro-table">
            <thead>
              <tr>
                <th>#</th>
                <th>O‘quvchi</th>
                <th>Telefon</th>
                <th>Davomat (${today})</th>
              </tr>
            </thead>
            <tbody>
              ${g.members
                .map((m, idx) => {
                  const att = appState.attendance.find(
                    (a) => a.groupId === g.id && a.studentId === m.id && a.date === today
                  );
                  const curStatus = att ? att.status : 'KELDI';
                  return `
                    <tr>
                      <td>${idx + 1}</td>
                      <td><strong>${escapeHtml(m.fullName)}</strong><br/><code>${escapeHtml(m.id)}</code></td>
                      <td>${escapeHtml(m.phone)}</td>
                      <td>
                        <div class="att-btns">
                          ${['KELDI', 'KELMADI', 'SABABLI']
                            .map(
                              (st) =>
                                `<button class="att-btn ${curStatus === st ? `active-${st}` : ''}" data-group="${escapeHtml(
                                  g.id
                                )}" data-stu="${escapeHtml(m.id)}" data-teacher="${escapeHtml(
                                  g.teacherId
                                )}" data-status="${st}" type="button">${st}</button>`
                            )
                            .join('')}
                        </div>
                      </td>
                    </tr>`;
                })
                .join('')}
            </tbody>
          </table>
        </article>
      `;
    })
    .join('');

  document.querySelectorAll('.att-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await api('/api/teacher/attendance', {
        method: 'POST',
        body: JSON.stringify({
          groupId: btn.dataset.group,
          studentId: btn.dataset.stu,
          teacherId: btn.dataset.teacher,
          date: today,
          status: btn.dataset.status
        })
      });
      renderAll();
      document.getElementById('statusMain').textContent =
        `DAVOMAT SAQLANDI · ${btn.dataset.stu} -> ${btn.dataset.status}`;
    });
  });
}

function renderAll() {
  if (!appState) return;
  updateStatusAndTicker();
  renderHome();
  renderEnroll();
  renderStudentCabinet();
  renderAdmin();
  renderTeacher();
}

async function init() {
  // Navigation tabs & desktop shortcuts
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });
  document.querySelectorAll('[data-goto]').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.goto));
  });
  document.querySelectorAll('.desktop-shortcut').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.nav));
  });

  // Modal close
  document.getElementById('modalOkBtn').addEventListener('click', closeModal);
  document.getElementById('modalCloseX').addEventListener('click', closeModal);

  // Student selector
  document.getElementById('selectStudentCabinet').addEventListener('change', (e) => {
    selectedStudentId = e.target.value;
    renderStudentCabinet();
  });

  // Teacher filters
  document.querySelectorAll('.teacher-filter').forEach((btn) => {
    btn.addEventListener('click', () => {
      teacherFilter = btn.dataset.teacher;
      document.querySelectorAll('.teacher-filter').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      renderTeacher();
    });
  });

  // Enrollment form
  document.getElementById('enrollForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    const payload = {
      fullName: form.fullName.value,
      phone: form.phone.value,
      courseId: form.courseId.value,
      level: form.level.value,
      preferredShift: form.preferredShift.value
    };
    const res = await api('/api/enroll', { method: 'POST', body: JSON.stringify(payload) });
    renderAll();
    if (res.ok) {
      form.reset();
      showModal({
        type: 'success',
        title: 'ARIZA QABUL QILINDI (F01)',
        heading: 'Kursga yozilish so‘rovi yaratildi!',
        message: res.message,
        suggestion: 'Endi "04 · Administrator" bo‘limidan ushbu o‘quvchini mos guruhga biriktirishingiz mumkin.'
      });
    } else {
      showModal({
        type: 'error',
        title: `RAD ETILDI (${res.code})`,
        heading: 'Ariza qabul qilinmadi!',
        message: res.reason,
        suggestion: res.suggestion || ''
      });
    }
  });

  document.getElementById('btnFillDuplicate').addEventListener('click', () => {
    document.getElementById('inpFullName').value = 'Sardorbek Olimov';
    document.getElementById('inpPhone').value = '+998901112233';
    document.getElementById('inpShift').value = 'Ertalabki';
  });

  // Reset demo
  async function resetDemo(silent = false) {
    await api('/api/demo/reset', { method: 'POST' });
    selectedStudentId = 'STU-001';
    renderAll();
    if (!silent) {
      showModal({
        type: 'info',
        title: 'DEMO TIKLANDI',
        heading: 'Boshlang‘ich holat qayta tiklandi',
        message: '1 ta kurs (WEB-101) va 2 ta guruh (AM-101: 3/5, PM-204: 4/5) boshlang‘ich holatga qaytdi.'
      });
    }
  }
  document.getElementById('btnResetDemo').addEventListener('click', () => resetDemo(false));

  // Guided Demo Scenario Buttons
  document.getElementById('demoStep1').addEventListener('click', async () => {
    await resetDemo(true);
    switchTab('home');
    document.getElementById('statusMain').textContent = '1-QADAM: Boshlang‘ich holat (AM-101: 2 bo‘sh, PM-204: 1 bo‘sh)';
  });

  document.getElementById('demoStep2').addEventListener('click', async () => {
    await resetDemo(true);
    selectedStudentId = 'STU-001';
    switchTab('student');
    const res = await api('/api/transfer', {
      method: 'POST',
      body: JSON.stringify({ studentId: 'STU-001', targetGroupId: 'GRP-PM', actor: 'O‘QUVCHI' })
    });
    renderAll();
    if (res.ok) {
      showModal({
        type: 'success',
        title: 'NAMOYISH · 2-QADAM (QABUL)',
        heading: 'Ertalabki → Kechki guruhga o‘tildi!',
        message: res.message,
        suggestion: 'Ertalabki guruhda o‘rin bo‘shadi (3 bo‘sh), Kechki guruhda o‘rin band bo‘ldi (5/5 to‘ldi)!'
      });
    }
  });

  document.getElementById('demoStep3').addEventListener('click', async () => {
    switchTab('student');
    const res = await api('/api/transfer', {
      method: 'POST',
      body: JSON.stringify({ studentId: 'STU-002', targetGroupId: 'GRP-PM', actor: 'O‘QUVCHI' })
    });
    renderAll();
    showModal({
      type: 'error',
      title: 'NAMOYISH · 3-QADAM (RAD ETISH)',
      heading: 'Bo‘sh joy yo‘qligi sababli rad etildi!',
      message: res.reason,
      suggestion: res.suggestion || ''
    });
  });

  document.getElementById('demoStep4').addEventListener('click', () => {
    teacherFilter = 'ALL';
    document.querySelectorAll('.teacher-filter').forEach((b) => {
      b.classList.toggle('active', b.dataset.teacher === 'ALL');
    });
    switchTab('teacher');
    renderTeacher();
    document.getElementById('statusMain').textContent = '4-QADAM: Ikkala o‘qituvchi yangilangan ro‘yxatni ko‘rmoqda';
  });

  // Load initial state
  await api('/api/state');
  renderAll();
}

init();
