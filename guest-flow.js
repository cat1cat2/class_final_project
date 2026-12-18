import { functions, httpsCallable } from './firebase.js';

const view = document.querySelector('#view');
const STORE_KEY = 'split-helper-guests-v1';
const money = n => new Intl.NumberFormat('zh-TW', { maximumFractionDigits: 0 }).format(Number(n) || 0);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
const store = () => { try { return JSON.parse(localStorage.getItem(STORE_KEY) || '{}'); } catch { return {}; } };
let activeKey = '';
let loaded = new Map();

function parseRoute(hash) {
  const raw = String(hash || '').replace(/^#/, '');
  const [route, ...query] = raw.split('&');
  const [kind, id] = route.split('=');
  if (kind !== 'join' && kind !== 'guest') return null;
  const params = new URLSearchParams(query.join('&'));
  return { kind, id: id || '', inviteToken: params.get('token') || '' };
}

function invoke(name, data) {
  return httpsCallable(functions, name)(data).then(result => result.data);
}

function loading(text) {
  view.innerHTML = `<section class="panel guest-panel"><div class="activity-symbol">✦</div><h1>${esc(text)}</h1><p class="subtitle">請稍候片刻。</p></section>`;
}

function failure(message) {
  view.innerHTML = `<section class="panel guest-panel"><div class="activity-symbol">!</div><h1>無法開啟活動</h1><p class="subtitle">${esc(message)}</p><button class="btn btn-secondary" data-guest-action="home">返回首頁</button></section>`;
}

function joinForm(invite) {
  document.querySelector('#crumbCurrent').textContent = '加入活動';
  view.innerHTML = `<div class="page-heading"><div><div class="eyebrow">JOIN AN ACTIVITY</div><h1>加入分帳活動</h1><p class="subtitle">加入後只能在這個瀏覽器查看活動。</p></div></div><section class="panel guest-panel"><div class="activity-symbol">🍽</div><div class="eyebrow">活動邀請</div><h2>${esc(invite.name)}</h2><p class="subtitle">帳單總額 $${money(invite.total)} ・ ${invite.participantCount} 位成員</p><div class="divider"></div><form id="guestJoinForm" data-activity-id="${esc(invite.id)}" data-invite-token="${esc(invite.inviteToken)}"><div class="field"><label>你的姓名 *</label><input required name="name" maxlength="30" placeholder="例如：陳怡安"></div><div class="field"><label>Email（選填）</label><input name="email" type="email" maxlength="120" placeholder="用於接收付款提醒"><small>只用於這筆活動的付款提醒，不會顯示給其他參與者。若留空就不會寄信。</small></div><div class="connection-note"><span>✦</span><p>加入後的查看權限只存在目前瀏覽器；清除瀏覽資料或換裝置後無法復原。</p></div><button class="btn btn-primary" style="width:100%" type="submit">加入活動</button></form></section>`;
}

function guestPage(data) {
  document.querySelector('#crumbCurrent').textContent = data.name;
  const due = data.participants.reduce((n, p) => n + Math.max(0, p.due - p.paid), 0);
  view.innerHTML = `<div class="page-heading"><div><div class="eyebrow">GUEST VIEW · THIS BROWSER</div><h1>${esc(data.name)}</h1><p class="subtitle">唯讀活動明細，Email 與管理操作不會顯示。</p></div><button class="btn btn-secondary" data-guest-action="refresh" data-id="${esc(data.id)}">↻ 重新整理</button></div><div class="detail-stats"><div class="detail-stat"><span>帳單總額</span><b>$${money(data.total)}</b></div><div class="detail-stat"><span>尚待收回</span><b>$${money(due)}</b></div><div class="detail-stat"><span>成員人數</span><b>${data.participants.length} 位</b></div><div class="detail-stat"><span>加入狀態</span><b style="font-size:13px;color:var(--green)">${data.joinOpen ? '活動進行中' : '已停止加入'}</b></div></div><section class="panel guest-panel"><div class="panel-heading"><h2>分帳明細</h2><span class="status status-open">只讀</span></div><div class="table-wrap"><table class="member-table"><thead><tr><th>成員</th><th>應付</th><th>已付</th><th>尚欠</th><th>狀態</th></tr></thead><tbody>${data.participants.map(p => `<tr><td><div class="member-name"><span class="member-avatar">${esc(String(p.name).slice(0,1))}</span>${esc(p.name)}${p.isYou?'（你）':''}</div></td><td>$${money(p.due)}</td><td class="amount-muted">$${money(p.paid)}</td><td>$${money(Math.max(0,p.due-p.paid))}</td><td><span class="status ${p.due-p.paid>0?'status-open':'status-done'}">${p.due-p.paid>0?'未結清':'已結清'}</span></td></tr>`).join('')}</tbody></table></div></section><section class="panel guest-panel"><div class="panel-heading"><h2>活動紀錄</h2></div><div class="log-list">${data.logs.length?data.logs.slice().reverse().map(item=>`<div class="log-item"><span class="log-dot"></span><div class="log-copy">${esc(item.text)}<time>${esc(new Intl.DateTimeFormat('zh-TW',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(item.at)))}</time></div></div>`).join(''):'<div class="muted">目前還沒有活動紀錄。</div>'}</div></section><p class="tip-line">這個頁面只使用目前瀏覽器保存的存取憑證。請不要清除瀏覽資料。</p>`;
}

function getSavedEntry(id) {
  const entry = store()[id];
  return entry && typeof entry.token === 'string' && typeof entry.participantId === 'string' ? entry : null;
}

async function loadRoute(route, key) {
  if (activeKey === key) return;
  activeKey = key;
  loading(route.kind === 'join' ? '正在確認邀請' : '正在載入活動');
  try {
    if (route.kind === 'join') {
      if (!route.inviteToken) throw new Error('邀請連結缺少驗證資料，請向建立者索取新連結。');
      const data = await invoke('previewInvite', { activityId: route.id, inviteToken: route.inviteToken });
      if (activeKey !== key) return;
      data.inviteToken = route.inviteToken;
      loaded.set(key, data);
      joinForm(data);
    } else {
      const saved = getSavedEntry(route.id);
      if (!saved) throw new Error('此活動沒有保存在目前瀏覽器。請從原本的加入連結重新加入。');
      const data = await invoke('getParticipantActivity', { activityId: route.id, participantId: saved.participantId, accessToken: saved.token });
      if (activeKey !== key) return;
      loaded.set(key, data);
      guestPage(data);
    }
  } catch (error) {
    if (activeKey === key) failure(error.message || '請確認邀請連結並稍後重試。');
  }
}

export function handleGuestRoute(hash) {
  const route = parseRoute(hash);
  if (!route) { activeKey = ''; return false; }
  const key = `${route.kind}:${route.id}:${route.inviteToken || ''}`;
  if (activeKey === key && loaded.has(key)) {
    if (route.kind === 'join') joinForm(loaded.get(key));
    else guestPage(loaded.get(key));
  } else {
    loadRoute(route, key);
  }
  return true;
}

export function savedGuestLinks() {
  const entries = Object.entries(store()).slice(0, 20);
  if (!entries.length) return '';
  return `<section class="panel guest-link-panel"><div class="panel-heading"><h2>這個瀏覽器加入的活動</h2><span class="eyebrow">LOCAL ACCESS</span></div><p class="muted">只有目前瀏覽器保存了查看憑證。</p>${entries.map(([id, item]) => `<a class="activity-row guest-link-row" href="#guest=${encodeURIComponent(id)}"><div class="activity-symbol">🍽</div><div class="activity-main"><b>${esc(item.name || '分帳活動')}</b><span>此瀏覽器可查看</span></div><span class="text-link">開啟 →</span></a>`).join('')}</section>`;
}

document.addEventListener('submit', async event => {
  const form = event.target;
  if (form.id !== 'guestJoinForm') return;
  event.preventDefault();
  const data = new FormData(form);
  const submit = form.querySelector('[type="submit"]');
  const participantId = crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const accessToken = btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  submit.disabled = true;
  submit.textContent = '正在加入…';
  try {
    const result = await invoke('joinActivity', {
      activityId: form.dataset.activityId,
      inviteToken: form.dataset.inviteToken,
      participantId,
      accessToken,
      name: String(data.get('name') || '').trim(),
      email: String(data.get('email') || '').trim()
    });
    const saved = store();
    saved[result.id] = { participantId, token: accessToken, name: result.participants.find(p => p.isYou)?.name || String(data.get('name')).trim(), addedAt: new Date().toISOString() };
    localStorage.setItem(STORE_KEY, JSON.stringify(saved));
    loaded.clear(); activeKey = '';
    location.hash = `#guest=${encodeURIComponent(result.id)}`;
  } catch (error) {
    submit.disabled = false;
    submit.textContent = '加入活動';
    const note = document.createElement('p');
    note.className = 'form-error';
    note.setAttribute('role','alert');
    note.textContent = error.message || '加入失敗，請稍後重試。';
    form.querySelector('.form-error')?.remove();
    form.insertBefore(note, submit);
  }
});

document.addEventListener('click', event => {
  const button = event.target.closest('[data-guest-action]');
  if (!button) return;
  if (button.dataset.guestAction === 'home') { location.hash = '#home'; return; }
  if (button.dataset.guestAction === 'refresh') {
    loaded.delete(`guest:${button.dataset.id}:`); activeKey = '';
    handleGuestRoute(location.hash);
  }
});
