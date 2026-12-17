/**
 * P10 — O'quv markazida kursga yozilish va guruh boshqaruvi
 * Biznes qoidalari va holat o'tishlari moduli (Pure ESM Business Logic).
 */

export function normalizePhone(phone) {
  return String(phone || '').replace(/[^\d+]/g, '').trim();
}

export function getGroupOccupancy(state, groupId) {
  const group = state.groups.find((g) => g.id === groupId);
  if (!group) return null;
  const members = state.students.filter((s) => s.groupId === groupId && s.status === 'FAOL');
  const enrolledCount = members.length;
  const freeSeats = Math.max(0, group.capacity - enrolledCount);
  const teacher = state.teachers.find((t) => t.id === group.teacherId) || null;
  const course = state.courses.find((c) => c.id === group.courseId) || null;

  return {
    ...group,
    teacher,
    course,
    enrolledCount,
    freeSeats,
    isFull: freeSeats === 0,
    members
  };
}

export function getEnrichedState(state) {
  const groups = state.groups.map((g) => getGroupOccupancy(state, g.id));
  const students = state.students.map((s) => {
    const group = groups.find((g) => g.id === s.groupId) || null;
    const course = state.courses.find((c) => c.id === s.courseId) || null;
    return {
      ...s,
      groupName: group ? group.name : null,
      groupCode: group ? group.code : null,
      room: group ? group.room : null,
      timeSlot: group ? group.timeSlot : null,
      days: group ? group.days : null,
      teacherName: group && group.teacher ? group.teacher.name : null,
      nextLessons: group ? group.nextLessons : [],
      courseTitle: course ? course.title : null
    };
  });

  return {
    ...state,
    groups,
    students
  };
}

function appendLog(state, actor, action, details) {
  const nextNum = state.auditLog.length + 1;
  state.auditLog.unshift({
    id: `LOG-${String(nextNum).padStart(3, '0')}`,
    timestamp: new Date().toISOString(),
    actor,
    action,
    details
  });
}

/**
 * B01 + F01: Yangi o'quvchi arizasini qabul qilish yoki takroriy/xato bo'lsa rad etish.
 */
export function submitEnrollmentRequest(rawState, payload) {
  const state = structuredClone(rawState);
  const fullName = String(payload?.fullName || '').trim();
  const phone = normalizePhone(payload?.phone);
  const courseId = String(payload?.courseId || 'KURS-01').trim();
  const level = String(payload?.level || '').trim();
  const preferredShift = String(payload?.preferredShift || '').trim();

  if (fullName.length < 3) {
    return {
      ok: false,
      code: 'VALIDATION_ERROR',
      reason: 'F.I.Sh. kamida 3 ta belgidan iborat bo‘lishi kerak.',
      suggestion: 'Iltimos, to‘liq ism-sharifingizni kiriting.',
      state
    };
  }

  if (!/^\+998\d{9}$/.test(phone)) {
    return {
      ok: false,
      code: 'INVALID_PHONE',
      reason: 'Telefon raqami +998XXXXXXXXX formatida bo‘lishi shart.',
      suggestion: 'Masalan: +998901234567 ko‘rinishida kiriting.',
      state
    };
  }

  const course = state.courses.find((c) => c.id === courseId);
  if (!course) {
    return {
      ok: false,
      code: 'COURSE_NOT_FOUND',
      reason: 'Tanlangan kurs tizimda topilmadi.',
      suggestion: 'Faol kurslardan birini tanlang.',
      state
    };
  }

  if (!course.levels.includes(level)) {
    return {
      ok: false,
      code: 'INVALID_LEVEL',
      reason: 'Tanlangan daraja ushbu kurs uchun mos emas.',
      suggestion: `Ruxsat etilgan darajalar: ${course.levels.join(', ')}.`,
      state
    };
  }

  // B01: Takroriy ariza yoki faol a'zolik tekshiruvi (telefon + kurs)
  const existingStudent = state.students.find(
    (s) => normalizePhone(s.phone) === phone && s.courseId === courseId && s.status === 'FAOL'
  );
  if (existingStudent) {
    appendLog(
      state,
      'TIZIM',
      'RAD_ETILDI_TAKRORIY',
      `${fullName} (${phone}) takroriy ariza sababli rad etildi — allaqachon faol o‘quvchi (${existingStudent.id}).`
    );
    return {
      ok: false,
      code: 'DUPLICATE_ENROLLMENT',
      reason: `B01 qoidasi: ${phone} raqami "${course.title}" kursiga allaqachon yozilgan (${existingStudent.fullName}).`,
      suggestion: 'Guruhni o‘zgartirish uchun "O‘quvchi kabineti"dan foydalaning.',
      state
    };
  }

  const existingPending = state.requests.find(
    (r) => normalizePhone(r.phone) === phone && r.courseId === courseId && r.status === 'KUTILMOQDA'
  );
  if (existingPending) {
    appendLog(
      state,
      'TIZIM',
      'RAD_ETILDI_KUTILMOQDA',
      `${fullName} (${phone}) takroriy so‘rov sababli rad etildi — faol so‘rov mavjud (${existingPending.id}).`
    );
    return {
      ok: false,
      code: 'DUPLICATE_REQUEST',
      reason: `B01 qoidasi: ${phone} raqami bo‘yicha ko‘rib chiqilayotgan ariza (${existingPending.id}) allaqachon mavjud.`,
      suggestion: 'Administrator tasdiqlashini kuting yoki boshqa telefon raqami bilan kiring.',
      state
    };
  }

  // B02: Tanlangan smenada bo'sh joy borligini tekshirish
  const targetGroups = state.groups
    .filter((g) => g.courseId === courseId && g.shift === preferredShift)
    .map((g) => getGroupOccupancy(state, g.id));

  if (targetGroups.length === 0) {
    return {
      ok: false,
      code: 'SHIFT_NOT_FOUND',
      reason: `"${preferredShift}" smenasi uchun guruh topilmadi.`,
      suggestion: 'Ertalabki yoki Kechki smenani tanlang.',
      state
    };
  }

  const availableInShift = targetGroups.filter((g) => g.freeSeats > 0);
  if (availableInShift.length === 0) {
    const alternatives = state.groups
      .map((g) => getGroupOccupancy(state, g.id))
      .filter((g) => g.courseId === courseId && g.freeSeats > 0);

    const altText =
      alternatives.length > 0
        ? `Muqobil bo‘sh guruh: ${alternatives.map((a) => `${a.name} (${a.timeSlot}, ${a.freeSeats} ta bo‘sh o‘rin)`).join('; ')}.`
        : 'Hozircha barcha guruhlar to‘lgan.';

    appendLog(
      state,
      'TIZIM',
      'RAD_ETILDI_SIGIM',
      `${fullName} (${phone}) "${preferredShift}" smenasida bo‘sh joy yo‘qligi sababli rad etildi.`
    );

    return {
      ok: false,
      code: 'GROUP_FULL',
      reason: `B02 qoidasi: "${preferredShift}" smenasidagi guruhda bo‘sh o‘rin qolmagan (0 ta bo‘sh joy).`,
      suggestion: altText,
      alternatives: alternatives.map((a) => ({ id: a.id, name: a.name, shift: a.shift, freeSeats: a.freeSeats })),
      state
    };
  }

  const reqNum = 100 + state.requests.length + 1;
  const newRequest = {
    id: `REQ-${reqNum}`,
    fullName,
    phone,
    courseId,
    level,
    preferredShift,
    status: 'KUTILMOQDA',
    reason: 'Administrator biriktirishini kutmoqda',
    createdAt: new Date().toISOString()
  };

  state.requests.unshift(newRequest);
  appendLog(
    state,
    'O‘QUVCHI',
    'ARIZA_YUBORILDI',
    `${fullName} (${phone}) "${preferredShift}" smenasi (${level}) uchun ariza yubordi [${newRequest.id}].`
  );

  return {
    ok: true,
    code: 'REQUEST_CREATED',
    message: `Arizangiz (${newRequest.id}) muvaffaqiyatli qabul qilindi!`,
    request: newRequest,
    state
  };
}

/**
 * F02 + F04: Administrator arizani mos guruhga biriktiradi yoki rad etadi.
 */
export function processEnrollmentRequest(rawState, { requestId, action, groupId, rejectReason }) {
  const state = structuredClone(rawState);
  const req = state.requests.find((r) => r.id === requestId);
  if (!req) {
    return { ok: false, code: 'REQUEST_NOT_FOUND', reason: 'Ariza topilmadi.', state };
  }
  if (req.status !== 'KUTILMOQDA') {
    return { ok: false, code: 'ALREADY_PROCESSED', reason: 'Ushbu ariza allaqachon ko‘rib chiqilgan.', state };
  }

  if (action === 'REJECT') {
    req.status = 'RAD_ETILDI';
    req.reason = String(rejectReason || 'Administrator tomonidan rad etildi').trim();
    appendLog(state, 'ADMIN', 'ARIZA_RAD_ETILDI', `${req.id} (${req.fullName}) rad etildi: ${req.reason}`);
    return {
      ok: true,
      code: 'REQUEST_REJECTED',
      message: `${req.fullName} arizasi rad etildi.`,
      request: req,
      state
    };
  }

  const occupancy = getGroupOccupancy(state, groupId);
  if (!occupancy) {
    return { ok: false, code: 'GROUP_NOT_FOUND', reason: 'Tanlangan guruh topilmadi.', state };
  }
  if (occupancy.freeSeats <= 0) {
    const alt = state.groups
      .map((g) => getGroupOccupancy(state, g.id))
      .find((g) => g.freeSeats > 0);
    return {
      ok: false,
      code: 'GROUP_FULL',
      reason: `B02 qoidasi: ${occupancy.name} (${occupancy.code}) guruhi to‘lgan (${occupancy.enrolledCount}/${occupancy.capacity}).`,
      suggestion: alt ? `Bo‘sh guruh mavjud: ${alt.name} (${alt.freeSeats} ta joy).` : 'Bo‘sh guruh yo‘q.',
      state
    };
  }

  const nextStuNum = state.students.length + 1;
  const student = {
    id: `STU-${String(nextStuNum).padStart(3, '0')}`,
    fullName: req.fullName,
    phone: req.phone,
    courseId: req.courseId,
    level: req.level,
    preferredShift: occupancy.shift,
    groupId: occupancy.id,
    status: 'FAOL',
    enrolledAt: new Date().toISOString()
  };

  state.students.push(student);
  req.status = 'TASDIQLANDI';
  req.assignedGroupId = occupancy.id;
  req.studentId = student.id;
  req.reason = `${occupancy.name} (${occupancy.code}) guruhiga biriktirildi`;

  appendLog(
    state,
    'ADMIN',
    'GURUHGA_BIRIKTIRILDI',
    `${req.fullName} -> ${occupancy.name} (${occupancy.code}, ${occupancy.room}) guruhiga biriktirildi.`
  );

  return {
    ok: true,
    code: 'ENROLLED',
    message: `${student.fullName} ${occupancy.name} (${occupancy.code}) guruhiga muvaffaqiyatli biriktirildi!`,
    student,
    state
  };
}

/**
 * F04 + Namoyish ssenariysi: O'quvchini bir guruhdan boshqa guruhga atomar o'tkazish
 * (masalan, Ertalabki guruhdan -> Kechki guruhga).
 */
export function transferStudentGroup(rawState, { studentId, targetGroupId, actor = 'O‘QUVCHI' }) {
  const state = structuredClone(rawState);
  const student = state.students.find((s) => s.id === studentId && s.status === 'FAOL');
  if (!student) {
    return {
      ok: false,
      code: 'STUDENT_NOT_FOUND',
      reason: 'Faol o‘quvchi topilmadi.',
      state
    };
  }

  if (student.groupId === targetGroupId) {
    return {
      ok: false,
      code: 'SAME_GROUP',
      reason: 'O‘quvchi allaqachon aynan shu guruhda tahsil olmoqda.',
      suggestion: 'Boshqa smenadagi guruhni tanlang.',
      state
    };
  }

  const fromGroup = getGroupOccupancy(state, student.groupId);
  const toGroup = getGroupOccupancy(state, targetGroupId);

  if (!toGroup) {
    return {
      ok: false,
      code: 'TARGET_GROUP_NOT_FOUND',
      reason: 'Ko‘chirilayotgan guruh topilmadi.',
      state
    };
  }

  if (toGroup.freeSeats <= 0) {
    appendLog(
      state,
      actor,
      'OCHISH_RAD_ETILDI',
      `${student.fullName}ni ${toGroup.name} (${toGroup.code}) guruhiga o‘tkazish rad etildi — bo‘sh o‘rin yo‘q (${toGroup.enrolledCount}/${toGroup.capacity}).`
    );
    return {
      ok: false,
      code: 'TARGET_GROUP_FULL',
      reason: `B02 qoidasi: ${toGroup.name} (${toGroup.code}) guruhida bo‘sh o‘rin qolmagan (${toGroup.enrolledCount}/${toGroup.capacity} band).`,
      suggestion: `Hozirgi guruhingizda (${fromGroup ? fromGroup.name : 'amaldagi'}) qolishingiz yoki bo‘sh o‘rin ochilishini kutishingiz mumkin.`,
      state
    };
  }

  const oldGroupId = student.groupId;
  student.groupId = toGroup.id;
  student.preferredShift = toGroup.shift;

  const updatedFrom = getGroupOccupancy(state, oldGroupId);
  const updatedTo = getGroupOccupancy(state, toGroup.id);

  appendLog(
    state,
    actor,
    'GURUH_ALMASHTIRILDI',
    `${student.fullName} (${student.id}) ${fromGroup.name} (${updatedFrom.enrolledCount}/${updatedFrom.capacity}) -> ${toGroup.name} (${updatedTo.enrolledCount}/${updatedTo.capacity}) guruhiga o‘tkazildi.`
  );

  return {
    ok: true,
    code: 'TRANSFERRED',
    message: `${student.fullName} "${fromGroup.name}" dan "${toGroup.name}" (${toGroup.timeSlot}, ${toGroup.room}) guruhiga o‘tkazildi!`,
    fromGroup: {
      id: updatedFrom.id,
      name: updatedFrom.name,
      freeSeats: updatedFrom.freeSeats,
      enrolledCount: updatedFrom.enrolledCount
    },
    toGroup: {
      id: updatedTo.id,
      name: updatedTo.name,
      freeSeats: updatedTo.freeSeats,
      enrolledCount: updatedTo.enrolledCount
    },
    state
  };
}

/**
 * F05: O'qituvchi o'z guruhidagi o'quvchi uchun davomat belgilaydi.
 */
export function markAttendance(rawState, { groupId, studentId, date, status, teacherId }) {
  const state = structuredClone(rawState);
  const validStatuses = ['KELDI', 'KELMADI', 'SABABLI'];
  if (!validStatuses.includes(status)) {
    return { ok: false, code: 'INVALID_STATUS', reason: 'Noto‘g‘ri davomat holati.', state };
  }

  const group = state.groups.find((g) => g.id === groupId);
  if (!group) {
    return { ok: false, code: 'GROUP_NOT_FOUND', reason: 'Guruh topilmadi.', state };
  }

  if (teacherId && group.teacherId !== teacherId) {
    return {
      ok: false,
      code: 'FORBIDDEN_TEACHER',
      reason: 'B03 qoidasi: O‘qituvchi faqat o‘ziga biriktirilgan guruh davomatini yurita oladi.',
      state
    };
  }

  const student = state.students.find((s) => s.id === studentId && s.groupId === groupId);
  if (!student) {
    return {
      ok: false,
      code: 'STUDENT_NOT_IN_GROUP',
      reason: 'Ushbu o‘quvchi mazkur guruh ro‘yxatida mavjud emas.',
      state
    };
  }

  const attendanceDate = String(date || new Date().toISOString().slice(0, 10));
  const existing = state.attendance.find(
    (a) => a.groupId === groupId && a.studentId === studentId && a.date === attendanceDate
  );

  if (existing) {
    existing.status = status;
  } else {
    state.attendance.push({ groupId, date: attendanceDate, studentId, status });
  }

  appendLog(
    state,
    'O‘QITUVCHI',
    'DAVOMAT_SAQLANDI',
    `${group.code} (${attendanceDate}): ${student.fullName} -> ${status}`
  );

  return {
    ok: true,
    code: 'ATTENDANCE_SAVED',
    message: `${student.fullName} uchun davomat (${status}) saqlandi.`,
    state
  };
}
