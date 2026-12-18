const { createHash, randomBytes, randomUUID } = require('node:crypto');
const { initializeApp } = require('firebase-admin/app');
const { FieldValue, getFirestore } = require('firebase-admin/firestore');
const { defineSecret, defineString } = require('firebase-functions/params');
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const { setGlobalOptions } = require('firebase-functions/v2');

initializeApp();
const store = getFirestore();
const region = 'asia-east1';
const webOrigin = 'https://cat1cat2.github.io';
const resendApiKey = defineSecret('RESEND_API_KEY');
const resendFromEmail = defineString('RESEND_FROM_EMAIL');

setGlobalOptions({ region, maxInstances: 3, memory: '256MiB' });

const cors = [webOrigin, 'http://localhost:8000', 'http://127.0.0.1:8000'];
const sha256 = value => createHash('sha256').update(value).digest('hex');
const cleanString = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const remaining = p => Math.max(0, Number(p.due || 0) - Number(p.paid || 0));
const activityRef = id => store.collection('activities').doc(id);
const logEntry = text => ({ text: text.slice(0, 180), at: new Date().toISOString() });

function requiredString(value, field, max = 200) {
  const cleaned = cleanString(value, max);
  if (!cleaned) throw new HttpsError('invalid-argument', `缺少或無效的 ${field}`);
  return cleaned;
}

function assertOwner(request, data) {
  if (!request.auth) throw new HttpsError('unauthenticated', '請先登入。');
  if (data.ownerUid !== request.auth.uid) throw new HttpsError('permission-denied', '只有活動建立者可以操作。');
}

function assertInviteMatches(data, token) {
  if (!data.joinOpen || data.status !== 'open') throw new HttpsError('failed-precondition', '此活動已停止加入。');
  if (!data.joinTokenHash || sha256(token) !== data.joinTokenHash) {
    throw new HttpsError('permission-denied', '邀請連結無效或已更新，請向建立者索取新連結。');
  }
}

function publicActivity(id, data, viewerParticipantId = '') {
  return {
    id,
    name: data.name,
    total: data.totalAmount,
    status: data.status,
    createdAt: data.createdAt,
    joinOpen: Boolean(data.joinOpen),
    participants: (data.participants || []).map(p => ({
      id: p.id,
      name: p.name,
      due: Number(p.due || 0),
      paid: Number(p.paid || 0),
      isYou: p.id === viewerParticipantId
    })),
    logs: (data.logs || []).map(item => ({ text: item.text, at: item.at }))
  };
}

exports.createInvite = onCall({ cors }, async request => {
  if (!request.auth) throw new HttpsError('unauthenticated', '請先登入。');
  const id = requiredString(request.data?.activityId, 'activityId', 100);
  const ref = activityRef(id);
  const existingToken = cleanString(request.data?.inviteToken, 200);
  let token = existingToken;
  let tokenHash = existingToken ? sha256(existingToken) : '';

  await store.runTransaction(async transaction => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists) throw new HttpsError('not-found', '找不到這筆活動。');
    const data = snapshot.data();
    assertOwner(request, data);
    if (!data.joinOpen || data.status !== 'open') throw new HttpsError('failed-precondition', '請先重新開啟加入功能。');
    if (token && tokenHash === data.joinTokenHash) return;
    token = randomBytes(32).toString('base64url');
    tokenHash = sha256(token);
    transaction.update(ref, { joinTokenHash: tokenHash });
  });

  return { token };
});

exports.previewInvite = onCall({ cors }, async request => {
  const id = requiredString(request.data?.activityId, 'activityId', 100);
  const token = requiredString(request.data?.inviteToken, 'inviteToken', 200);
  const snapshot = await activityRef(id).get();
  if (!snapshot.exists) throw new HttpsError('not-found', '找不到這筆活動。');
  const data = snapshot.data();
  assertInviteMatches(data, token);
  return {
    id,
    name: data.name,
    total: data.totalAmount,
    participantCount: (data.participants || []).length
  };
});

exports.joinActivity = onCall({ cors }, async request => {
  const id = requiredString(request.data?.activityId, 'activityId', 100);
  const inviteToken = requiredString(request.data?.inviteToken, 'inviteToken', 200);
  const participantId = requiredString(request.data?.participantId, 'participantId', 80);
  const accessToken = requiredString(request.data?.accessToken, 'accessToken', 200);
  const name = requiredString(request.data?.name, 'name', 30);
  const email = cleanString(request.data?.email, 120).toLowerCase();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpsError('invalid-argument', 'Email 格式不正確。');
  }
  if (accessToken.length < 40 || !/^[A-Za-z0-9_-]+$/.test(accessToken)) {
    throw new HttpsError('invalid-argument', '瀏覽器存取憑證格式錯誤。');
  }

  const ref = activityRef(id);
  const tokenRef = ref.collection('guestTokens').doc(participantId);
  let result;
  await store.runTransaction(async transaction => {
    const [snapshot, tokenSnapshot] = await Promise.all([
      transaction.get(ref), transaction.get(tokenRef)
    ]);
    if (!snapshot.exists) throw new HttpsError('not-found', '找不到這筆活動。');
    const data = snapshot.data();
    if (tokenSnapshot.exists) {
      const saved = tokenSnapshot.data();
      if (saved.accessTokenHash !== sha256(accessToken) || saved.revokedAt) {
        throw new HttpsError('already-exists', '這個加入請求已使用，請重新開啟邀請連結。');
      }
      result = publicActivity(id, data, participantId);
      return;
    }

    assertInviteMatches(data, inviteToken);
    const participants = data.participants || [];
    if (participants.length >= 50) throw new HttpsError('resource-exhausted', '活動已達 50 位成員上限。');
    if (participants.some(p => String(p.name).toLocaleLowerCase('zh-TW') === name.toLocaleLowerCase('zh-TW'))) {
      throw new HttpsError('already-exists', '這個姓名已在活動中，請先向建立者確認。');
    }

    const member = { id: participantId, name, email, due: 0, paid: 0 };
    transaction.update(ref, {
      participants: [...participants, member],
      logs: [...(data.logs || []), logEntry(`${name} 已加入活動`)].slice(-300)
    });
    transaction.create(tokenRef, {
      accessTokenHash: sha256(accessToken),
      participantId,
      createdAt: new Date().toISOString(),
      revokedAt: null
    });
    result = publicActivity(id, { ...data, participants: [...participants, member] }, participantId);
  });

  return result;
});

exports.getParticipantActivity = onCall({ cors }, async request => {
  const id = requiredString(request.data?.activityId, 'activityId', 100);
  const participantId = requiredString(request.data?.participantId, 'participantId', 80);
  const accessToken = requiredString(request.data?.accessToken, 'accessToken', 200);
  const ref = activityRef(id);
  const tokenRef = ref.collection('guestTokens').doc(participantId);
  const [activitySnapshot, tokenSnapshot] = await Promise.all([ref.get(), tokenRef.get()]);
  if (!activitySnapshot.exists || !tokenSnapshot.exists) throw new HttpsError('permission-denied', '此瀏覽器沒有這筆活動的查看權限。');
  const credential = tokenSnapshot.data();
  if (credential.revokedAt || credential.accessTokenHash !== sha256(accessToken)) {
    throw new HttpsError('permission-denied', '此瀏覽器的查看權限已失效。');
  }
  return publicActivity(id, activitySnapshot.data(), participantId);
});

function safeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

async function sendResendEmail({ to, subject, html, idempotencyKey }) {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${resendApiKey.value()}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': idempotencyKey
    },
    body: JSON.stringify({ from: resendFromEmail.value(), to: [to], subject, html })
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.message || `Resend API returned ${response.status}`);
  return body.id || '';
}

async function sendActivityReminders({ activityId, type, participantIds = [], manualRequestId = '' }) {
  const ref = activityRef(activityId);
  const initial = await ref.get();
  if (!initial.exists) throw new HttpsError('not-found', '找不到這筆活動。');
  const data = initial.data();
  const people = (data.participants || []).filter(p =>
    remaining(p) > 0 && p.email && (type !== 'manual' || participantIds.includes(p.id))
  );
  let sent = 0;
  let failed = 0;
  let skipped = 0;

  for (const person of people) {
    const eventKey = type === 'manual'
      ? `manual_${manualRequestId}_${person.id}`
      : `${type}_${person.id}_v1`;
    const emailRef = ref.collection('emailLogs').doc(eventKey);
    const reserved = await store.runTransaction(async transaction => {
      const [activitySnapshot, logSnapshot] = await Promise.all([
        transaction.get(ref), transaction.get(emailRef)
      ]);
      if (!activitySnapshot.exists) return null;
      const latest = activitySnapshot.data();
      const current = (latest.participants || []).find(p => p.id === person.id);
      if (!current || !current.email || remaining(current) <= 0 || latest.status !== 'open') return null;
      if (type === 'initial' && latest.initialSentAt) return null;
      if (type === 'auto' && (latest.autoReminderSent || !latest.initialSentAt || Date.parse(latest.initialSentAt) > Date.now() - 48 * 60 * 60 * 1000)) return null;
      if (logSnapshot.exists && logSnapshot.data().status === 'sent') return null;
      const amount = remaining(current);
      transaction.set(emailRef, {
        type,
        participantId: person.id,
        recipient: current.email,
        amountSnapshot: amount,
        status: 'pending',
        updatedAt: new Date().toISOString()
      }, { merge: true });
      return { amount, name: current.name, email: current.email, activityName: latest.name };
    });
    if (!reserved) { skipped += 1; continue; }

    const title = type === 'initial' ? '分帳金額已確認' : type === 'auto' ? '分帳付款提醒' : '分帳付款提醒';
    const html = `<div style="font-family:Arial,'Noto Sans TC',sans-serif;color:#24312a;line-height:1.8"><h2>${safeHtml(title)}</h2><p>你好，${safeHtml(reserved.name)}：</p><p>活動「${safeHtml(reserved.activityName)}」目前尚欠 <strong>NT$${reserved.amount.toLocaleString('zh-TW')}</strong>。</p><p>請回到你加入活動的原瀏覽器查看分帳明細；為保護活動資料，Email 不附帶跨裝置查看連結。</p><p style="color:#6d7a70;font-size:13px">此信由分帳小幫手寄出。若你不認得這筆活動，請忽略此信。</p></div>`;
    try {
      const providerMessageId = await sendResendEmail({
        to: reserved.email,
        subject: `${title}｜${reserved.activityName}`,
        html,
        idempotencyKey: `split-${activityId}-${eventKey}`.slice(0, 250)
      });
      await emailRef.set({ status: 'sent', providerMessageId, sentAt: new Date().toISOString() }, { merge: true });
      sent += 1;
    } catch (error) {
      console.error('Resend delivery failed', { activityId, participantId: person.id, message: error.message });
      await emailRef.set({ status: 'failed', errorMessage: String(error.message).slice(0, 180), failedAt: new Date().toISOString() }, { merge: true });
      failed += 1;
    }
  }

  if (type === 'initial' && (sent > 0 || failed > 0)) {
    await ref.update({ initialSentAt: new Date().toISOString(), autoReminderSent: false });
  }
  if (type === 'auto' && failed === 0) {
    await ref.update({ autoReminderSent: true });
  }
  if (type === 'auto' && failed > 0) {
    await ref.update({ autoReminderSent: false });
  }
  if (sent > 0) {
    const labels = { initial: '首次 Email 通知', manual: '手動 Email 提醒', auto: '48 小時 Email 提醒' };
    await store.runTransaction(async transaction => {
      const snapshot = await transaction.get(ref);
      if (!snapshot.exists) return;
      const logs = snapshot.data().logs || [];
      transaction.update(ref, { logs: [...logs, logEntry(`${labels[type]}已寄給 ${sent} 位成員`)].slice(-300) });
    });
  }
  return { sent, failed, skipped, eligible: people.length };
}

exports.sendReminders = onCall({ cors, secrets: [resendApiKey] }, async request => {
  if (!request.auth) throw new HttpsError('unauthenticated', '請先登入。');
  const activityId = requiredString(request.data?.activityId, 'activityId', 100);
  const type = request.data?.type;
  if (!['initial', 'manual'].includes(type)) throw new HttpsError('invalid-argument', '提醒類型無效。');
  const ref = activityRef(activityId);
  const snapshot = await ref.get();
  if (!snapshot.exists) throw new HttpsError('not-found', '找不到這筆活動。');
  assertOwner(request, snapshot.data());
  if (type === 'initial' && snapshot.data().initialSentAt) {
    throw new HttpsError('failed-precondition', '首次通知已寄送；後續請使用手動提醒。');
  }
  const ids = Array.isArray(request.data?.participantIds)
    ? request.data.participantIds.map(id => cleanString(id, 80)).filter(Boolean).slice(0, 50)
    : [];
  const requestId = type === 'manual'
    ? requiredString(request.data?.requestId, 'requestId', 80)
    : 'first';
  const result = await sendActivityReminders({ activityId, type, participantIds: ids, manualRequestId: requestId });
  return result;
});

exports.sendScheduledReminders = onSchedule({
  schedule: 'every 15 minutes',
  timeZone: 'Asia/Taipei',
  maxInstances: 1,
  secrets: [resendApiKey]
}, async () => {
  const cutoff = Date.now() - 48 * 60 * 60 * 1000;
  const snapshot = await store.collection('activities').where('status', '==', 'open').get();
  for (const item of snapshot.docs) {
    const data = item.data();
    const sentAt = Date.parse(data.initialSentAt || '');
    if (data.status !== 'open' || !Number.isFinite(sentAt) || sentAt > cutoff || data.autoReminderSent) continue;
    await sendActivityReminders({ activityId: item.id, type: 'auto' });
  }
});
