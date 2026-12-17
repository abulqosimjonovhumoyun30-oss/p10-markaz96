import {
  getEnrichedState,
  markAttendance,
  processEnrollmentRequest,
  submitEnrollmentRequest,
  transferStudentGroup
} from '../rules/enrollmentRules.js';

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString('utf-8').trim();
  if (!text) return {};
  return JSON.parse(text);
}

export async function handleApiRequest(req, res, store) {
  const url = new URL(req.url, 'http://localhost');
  const pathname = url.pathname;
  const method = req.method || 'GET';

  try {
    if (method === 'GET' && pathname === '/api/health') {
      return sendJson(res, 200, { ok: true, service: 'P10-MARKAZ-96', timestamp: new Date().toISOString() });
    }

    if (method === 'GET' && pathname === '/api/state') {
      const state = store.read();
      return sendJson(res, 200, { ok: true, state: getEnrichedState(state) });
    }

    if (method === 'POST' && pathname === '/api/enroll') {
      const body = await readJsonBody(req);
      const current = store.read();
      const result = submitEnrollmentRequest(current, body);
      store.write(result.state);
      return sendJson(res, result.ok ? 201 : 400, {
        ...result,
        state: getEnrichedState(result.state)
      });
    }

    if (method === 'POST' && pathname === '/api/admin/process-request') {
      const body = await readJsonBody(req);
      const current = store.read();
      const result = processEnrollmentRequest(current, body);
      if (result.ok) {
        store.write(result.state);
      }
      return sendJson(res, result.ok ? 200 : 400, {
        ...result,
        state: getEnrichedState(result.state)
      });
    }

    if (method === 'POST' && pathname === '/api/transfer') {
      const body = await readJsonBody(req);
      const current = store.read();
      const result = transferStudentGroup(current, body);
      store.write(result.state);
      return sendJson(res, result.ok ? 200 : 409, {
        ...result,
        state: getEnrichedState(result.state)
      });
    }

    if (method === 'POST' && pathname === '/api/teacher/attendance') {
      const body = await readJsonBody(req);
      const current = store.read();
      const result = markAttendance(current, body);
      if (result.ok) {
        store.write(result.state);
      }
      return sendJson(res, result.ok ? 200 : 400, {
        ...result,
        state: getEnrichedState(result.state)
      });
    }

    if (method === 'POST' && pathname === '/api/demo/reset') {
      const fresh = store.reset();
      return sendJson(res, 200, {
        ok: true,
        message: 'Barcha demo ma’lumotlar boshlang‘ich holatga qaytarildi.',
        state: getEnrichedState(fresh)
      });
    }

    return sendJson(res, 404, { ok: false, reason: 'API yo‘nalishi topilmadi.' });
  } catch (err) {
    return sendJson(res, 500, {
      ok: false,
      reason: 'Serverda kutilmagan xatolik yuz berdi.',
      error: err.message
    });
  }
}
