const state = {
  token: localStorage.getItem('civiclink_token') || '',
  user: null,
  assignees: [],
};

const el = (id) => document.getElementById(id);

function statusClass(status) {
  return `badge badge-${String(status || '').toLowerCase().replace(/\s+/g, '-')}`;
}

function showError(targetId, message) {
  const node = el(targetId);
  if (!message) {
    node.textContent = '';
    node.classList.add('hidden');
    return;
  }
  node.textContent = message;
  node.classList.remove('hidden');
}

async function apiFetch(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (state.token) {
    headers.set('Authorization', `Bearer ${state.token}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

function setAuthTabs(mode) {
  const isLogin = mode === 'login';
  el('tab-login').classList.toggle('active', isLogin);
  el('tab-register').classList.toggle('active', !isLogin);
  el('login-form').classList.toggle('hidden', !isLogin);
  el('register-form').classList.toggle('hidden', isLogin);
  showError('login-error', '');
  showError('register-error', '');
}

function renderWorkspace() {
  const signedIn = Boolean(state.user);
  el('auth-section').classList.toggle('hidden', signedIn);
  el('user-bar').classList.toggle('hidden', !signedIn);

  if (!signedIn) {
    el('reporter-section').classList.add('hidden');
    el('admin-section').classList.add('hidden');
    return;
  }

  el('user-pill').textContent = `${state.user.full_name} (${state.user.role})`;
  const isAdmin = state.user.role === 'admin';
  el('reporter-section').classList.toggle('hidden', isAdmin);
  el('admin-section').classList.toggle('hidden', !isAdmin);

  if (isAdmin) {
    loadAdminData();
  } else {
    loadMyReports();
  }
}

function createReportCard(report, isAdmin) {
  const card = document.createElement('div');
  card.className = 'report-item';

  const top = document.createElement('div');
  top.className = 'report-item-top';

  const ref = document.createElement('span');
  ref.className = 'ref-code';
  ref.textContent = report.reference_code;

  const badge = document.createElement('span');
  badge.className = statusClass(report.status);
  badge.textContent = report.status;

  top.append(ref, badge);

  const title = document.createElement('strong');
  title.textContent = report.title;

  const meta = document.createElement('div');
  meta.className = 'report-meta';
  const parts = [report.environment, report.category];
  if (report.location_text) parts.push(report.location_text);
  if (isAdmin && report.reporter_name) parts.push(`By: ${report.reporter_name}`);
  if (report.assignee_name) parts.push(`Assigned: ${report.assignee_name}`);
  meta.textContent = parts.join(' • ');

  const actions = document.createElement('div');
  const viewBtn = document.createElement('button');
  viewBtn.type = 'button';
  viewBtn.className = 'btn btn-secondary btn-sm';
  viewBtn.textContent = isAdmin ? 'Review & Update' : 'Track & History';
  viewBtn.addEventListener('click', () => openReportModal(report.id, isAdmin));
  actions.appendChild(viewBtn);

  card.append(top, title, meta, actions);
  return card;
}

async function loadMyReports() {
  const list = el('my-reports-list');
  list.textContent = 'Loading reports...';
  try {
    const { reports } = await apiFetch('/api/reports/mine');
    list.innerHTML = '';
    if (reports.length === 0) {
      list.textContent = 'You have not submitted any reports yet.';
      return;
    }
    reports.forEach((r) => list.appendChild(createReportCard(r, false)));
  } catch (err) {
    list.textContent = err.message;
  }
}

async function loadAdminData() {
  const list = el('admin-reports-list');
  list.textContent = 'Loading reports...';
  try {
    const [assigneesRes, reportsRes] = await Promise.all([
      apiFetch('/api/admin/assignees'),
      apiFetch(
        `/api/admin/reports?${new URLSearchParams({
          status: el('filter-status').value,
          environment: el('filter-environment').value,
          search: el('filter-search').value.trim(),
        }).toString()}`
      ),
    ]);
    state.assignees = assigneesRes.assignees;
    list.innerHTML = '';
    if (reportsRes.reports.length === 0) {
      list.textContent = 'No reports match the current filters.';
      return;
    }
    reportsRes.reports.forEach((r) => list.appendChild(createReportCard(r, true)));
  } catch (err) {
    list.textContent = err.message;
  }
}

async function openReportModal(reportId, isAdmin) {
  const modal = el('detail-modal');
  const body = el('modal-body');
  modal.classList.remove('hidden');
  body.textContent = 'Loading details...';

  try {
    const [{ report }, { history }] = await Promise.all([
      apiFetch(`/api/reports/${reportId}`),
      apiFetch(`/api/reports/${reportId}/history`),
    ]);

    el('modal-ref').textContent = report.reference_code;
    el('modal-title').textContent = report.title;
    body.innerHTML = '';

    const summary = document.createElement('p');
    summary.textContent = report.description;
    body.appendChild(summary);

    const meta = document.createElement('p');
    meta.className = 'report-meta';
    meta.textContent = `Status: ${report.status} • Environment: ${report.environment} • Category: ${report.category}${report.location_text ? ` • Location: ${report.location_text}` : ''}`;
    body.appendChild(meta);

    if (report.photo_path) {
      const img = document.createElement('img');
      img.src = report.photo_path;
      img.alt = 'Uploaded report evidence';
      img.className = 'report-photo';
      body.appendChild(img);
    }

    if (isAdmin) {
      const adminForm = document.createElement('form');
      adminForm.className = 'form-stack';
      adminForm.style.marginTop = '16px';
      adminForm.innerHTML = `
        <hr style="border:none;border-top:1px solid var(--border);width:100%;" />
        <h3>Update Status / Assignment</h3>
        <div class="grid-two-tight">
          <label>
            <span>Status</span>
            <select id="admin-status">
              ${['Submitted', 'Under Review', 'Assigned', 'In Progress', 'Resolved', 'Rejected']
                .map((s) => `<option value="${s}" ${s === report.status ? 'selected' : ''}>${s}</option>`)
                .join('')}
            </select>
          </label>
          <label>
            <span>Assign to</span>
            <select id="admin-assignee">
              <option value="">Unassigned</option>
              ${state.assignees
                .map(
                  (a) =>
                    `<option value="${a.id}" ${report.assigned_to === a.id ? 'selected' : ''}>${a.full_name}</option>`
                )
                .join('')}
            </select>
          </label>
        </div>
        <label>
          <span>Note (required if Rejected)</span>
          <textarea id="admin-note" rows="2" placeholder="Add a status note or rejection reason"></textarea>
        </label>
        <p id="admin-update-msg" class="alert hidden"></p>
        <button class="btn btn-primary" type="submit">Save update</button>
      `;

      adminForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const msg = el('admin-update-msg');
        msg.className = 'alert hidden';
        try {
          const res = await apiFetch(`/api/admin/reports/${report.id}`, {
            method: 'PATCH',
            body: JSON.stringify({
              status: el('admin-status').value,
              assigned_to: el('admin-assignee').value || null,
              note: el('admin-note').value,
            }),
          });
          msg.className = 'alert alert-success';
          msg.textContent = `Updated! SMS (${res.sms.mode}): ${res.sms.delivered ? 'sent' : 'failed safely'}.`;
          loadAdminData();
          openReportModal(report.id, true);
        } catch (err) {
          msg.className = 'alert alert-error';
          msg.textContent = err.message;
        }
      });

      body.appendChild(adminForm);
    }

    const histHeading = document.createElement('h3');
    histHeading.style.marginTop = '18px';
    histHeading.textContent = 'Status History';
    body.appendChild(histHeading);

    const ul = document.createElement('ul');
    ul.className = 'timeline';
    history.forEach((h) => {
      const li = document.createElement('li');
      const transition = h.old_status ? `${h.old_status} → ${h.new_status}` : h.new_status;
      li.textContent = `${transition} — ${h.note || 'No note'} (${h.changed_by_name}, ${h.changed_at})`;
      ul.appendChild(li);
    });
    body.appendChild(ul);
  } catch (err) {
    body.textContent = err.message;
  }
}

function closeModal() {
  el('detail-modal').classList.add('hidden');
}

el('tab-login').addEventListener('click', () => setAuthTabs('login'));
el('tab-register').addEventListener('click', () => setAuthTabs('register'));

el('demo-reporter-btn').addEventListener('click', () => {
  el('login-email').value = 'ama.mensah@civiclink.edu';
  el('login-password').value = 'ReporterPass123!';
});

el('demo-admin-btn').addEventListener('click', () => {
  el('login-email').value = 'admin@civiclink.edu';
  el('login-password').value = 'AdminPass123!';
});

el('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  showError('login-error', '');
  try {
    const data = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: el('login-email').value,
        password: el('login-password').value,
      }),
    });
    state.token = data.token;
    state.user = data.user;
    localStorage.setItem('civiclink_token', data.token);
    renderWorkspace();
  } catch (err) {
    showError('login-error', err.message);
  }
});

el('register-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  showError('register-error', '');
  try {
    const data = await apiFetch('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        full_name: el('reg-name').value,
        email: el('reg-email').value,
        phone: el('reg-phone').value,
        password: el('reg-password').value,
      }),
    });
    state.token = data.token;
    state.user = data.user;
    localStorage.setItem('civiclink_token', data.token);
    renderWorkspace();
  } catch (err) {
    showError('register-error', err.message);
  }
});

el('logout-btn').addEventListener('click', () => {
  state.token = '';
  state.user = null;
  localStorage.removeItem('civiclink_token');
  renderWorkspace();
});

el('report-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  showError('report-error', '');
  el('report-success').classList.add('hidden');

  try {
    const formData = new FormData();
    formData.append('environment', el('rep-environment').value);
    formData.append('category', el('rep-category').value);
    formData.append('title', el('rep-title').value);
    formData.append('description', el('rep-description').value);
    formData.append('location_text', el('rep-location').value);
    const file = el('rep-photo').files[0];
    if (file) formData.append('photo', file);

    const data = await apiFetch('/api/reports', {
      method: 'POST',
      body: formData,
    });

    el('report-form').reset();
    const success = el('report-success');
    success.textContent = `Report submitted! Reference code: ${data.report.reference_code} (SMS ${data.sms.mode}: ${data.sms.delivered ? 'sent' : 'logged fallback'})`;
    success.classList.remove('hidden');
    loadMyReports();
  } catch (err) {
    showError('report-error', err.message);
  }
});

el('refresh-mine-btn').addEventListener('click', loadMyReports);
el('refresh-admin-btn').addEventListener('click', loadAdminData);
el('filter-status').addEventListener('change', loadAdminData);
el('filter-environment').addEventListener('change', loadAdminData);
el('filter-search').addEventListener('input', loadAdminData);
el('modal-close-btn').addEventListener('click', closeModal);
el('modal-close-backdrop').addEventListener('click', closeModal);

async function bootstrap() {
  if (!state.token) {
    renderWorkspace();
    return;
  }
  try {
    const { user } = await apiFetch('/api/auth/me');
    state.user = user;
  } catch {
    state.token = '';
    localStorage.removeItem('civiclink_token');
  }
  renderWorkspace();
}

bootstrap();
