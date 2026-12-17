import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  getGroupOccupancy,
  markAttendance,
  processEnrollmentRequest,
  submitEnrollmentRequest,
  transferStudentGroup
} from '../src/rules/enrollmentRules.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const seedPath = path.join(__dirname, '..', 'data', 'seed.json');
const loadSeed = () => JSON.parse(fs.readFileSync(seedPath, 'utf-8'));

test('TEST-01 (QABUL / AC01): To‘g‘ri ariza qabul qilinadi va Administrator bo‘sh guruhga biriktiradi', () => {
  const seed = loadSeed();
  const res = submitEnrollmentRequest(seed, {
    fullName: 'Dilnoza Karimova',
    phone: '+998909998877',
    courseId: 'KURS-01',
    level: 'Boshlang‘ich',
    preferredShift: 'Ertalabki'
  });

  assert.equal(res.ok, true);
  assert.equal(res.code, 'REQUEST_CREATED');
  assert.equal(res.request.status, 'KUTILMOQDA');

  const assigned = processEnrollmentRequest(res.state, {
    requestId: res.request.id,
    action: 'APPROVE',
    groupId: 'GRP-AM'
  });

  assert.equal(assigned.ok, true);
  assert.equal(assigned.student.groupId, 'GRP-AM');
  const am = getGroupOccupancy(assigned.state, 'GRP-AM');
  assert.equal(am.enrolledCount, 4);
  assert.equal(am.freeSeats, 1);
});

test('TEST-02 (QABUL / AC03): Ertalabki guruhdan Kechki guruhga o‘tish — eski joy bo‘shaydi, yangisi band bo‘ladi', () => {
  const seed = loadSeed();
  const amBefore = getGroupOccupancy(seed, 'GRP-AM');
  const pmBefore = getGroupOccupancy(seed, 'GRP-PM');
  assert.equal(amBefore.freeSeats, 2); // 3/5 band
  assert.equal(pmBefore.freeSeats, 1); // 4/5 band

  const transfer = transferStudentGroup(seed, {
    studentId: 'STU-001',
    targetGroupId: 'GRP-PM',
    actor: 'O‘QUVCHI'
  });

  assert.equal(transfer.ok, true);
  assert.equal(transfer.code, 'TRANSFERRED');
  assert.equal(transfer.fromGroup.freeSeats, 3); // Ertalabki guruhda o'rin bo'shadi!
  assert.equal(transfer.toGroup.freeSeats, 0);   // Kechki guruhda o'rin band bo'ldi (5/5)!
});

test('TEST-03 (RAD ETISH / B02 + AC04): Bo‘sh o‘rin qolmagan Kechki guruhga o‘tish yoki yozilish rad etiladi', () => {
  const seed = loadSeed();
  // Avval STU-001 ni Kechki guruhga o'tkazamiz, shunda Kechki guruh 5/5 (0 bo'sh) bo'ladi
  const step1 = transferStudentGroup(seed, {
    studentId: 'STU-001',
    targetGroupId: 'GRP-PM'
  });
  assert.equal(step1.ok, true);

  // Endi STU-002 ham Kechki guruhga o'tmoqchi -> RAD ETILISHI KERAK
  const rejectedTransfer = transferStudentGroup(step1.state, {
    studentId: 'STU-002',
    targetGroupId: 'GRP-PM'
  });
  assert.equal(rejectedTransfer.ok, false);
  assert.equal(rejectedTransfer.code, 'TARGET_GROUP_FULL');
  assert.match(rejectedTransfer.reason, /bo‘sh o‘rin qolmagan/i);

  // Yangi o'quvchi Kechki smenaga yozilmoqchi -> RAD ETILADI va Ertalabki guruh taklif qilinadi
  const rejectedEnroll = submitEnrollmentRequest(step1.state, {
    fullName: 'Bekzod Nurmatov',
    phone: '+998911234567',
    courseId: 'KURS-01',
    level: 'Boshlang‘ich',
    preferredShift: 'Kechki'
  });
  assert.equal(rejectedEnroll.ok, false);
  assert.equal(rejectedEnroll.code, 'GROUP_FULL');
  assert.match(rejectedEnroll.suggestion, /Ertalabki guruh/i);
});

test('TEST-04 (RAD ETISH / B01): Bir telefon + bir kurs bo‘yicha takroriy ariza rad etiladi, ma’lumot o‘chmaydi', () => {
  const seed = loadSeed();
  const res = submitEnrollmentRequest(seed, {
    fullName: 'Sardorbek Olimov',
    phone: '+998901112233', // STU-001 allaqachon faol
    courseId: 'KURS-01',
    level: 'Boshlang‘ich',
    preferredShift: 'Ertalabki'
  });

  assert.equal(res.ok, false);
  assert.equal(res.code, 'DUPLICATE_ENROLLMENT');
  assert.equal(res.state.students.length, seed.students.length);
});

test('TEST-05 (AC05 / B03): O‘qituvchi faqat o‘z guruhi uchun davomat belgilay oladi', () => {
  const seed = loadSeed();
  const forbidden = markAttendance(seed, {
    groupId: 'GRP-AM',
    studentId: 'STU-001',
    date: '2026-12-17',
    status: 'KELDI',
    teacherId: 'TCH-02' // Kechki guruh o'qituvchisi Ertalabki guruhga kirolmaydi
  });
  assert.equal(forbidden.ok, false);
  assert.equal(forbidden.code, 'FORBIDDEN_TEACHER');

  const allowed = markAttendance(seed, {
    groupId: 'GRP-AM',
    studentId: 'STU-001',
    date: '2026-12-17',
    status: 'KELDI',
    teacherId: 'TCH-01'
  });
  assert.equal(allowed.ok, true);
  assert.equal(allowed.code, 'ATTENDANCE_SAVED');
});
