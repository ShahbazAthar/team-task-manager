const $ = (selector) => document.querySelector(selector);
const state = { token: localStorage.getItem('team-task-token'), user: null, tasks: [], projects: [], authMode: 'login', view: 'overview', modalMode: 'task' };

const api = async (path, options = {}) => {
  const headers = { ...(options.headers || {}) };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  if (options.body && !(options.body instanceof URLSearchParams)) headers['Content-Type'] = 'application/json';
  const response = await fetch(path, { ...options, headers });
  if (!response.ok) {
    let message = 'Something went wrong. Please try again.';
    try { const body = await response.json(); message = body.detail || message; } catch {}
    if (response.status === 401 && state.token) logout(false);
    throw new Error(message);
  }
  return response.json();
};

function showToast(message) {
  const toast = $('#toast'); toast.textContent = message; toast.classList.add('show');
  clearTimeout(showToast.timer); showToast.timer = setTimeout(() => toast.classList.remove('show'), 2800);
}

function setAuthMode(mode) {
  state.authMode = mode;
  const signup = mode === 'signup';
  $('#auth-title').textContent = signup ? 'Create your account' : 'Welcome back';
  $('#auth-subtitle').textContent = signup ? 'A better workday starts with a little more clarity.' : 'Sign in to pick up where you left off.';
  $('#name-field').classList.toggle('hidden', !signup);
  $('#name-input').required = signup;
  $('#password-input').autocomplete = signup ? 'new-password' : 'current-password';
  $('#auth-submit-text').textContent = signup ? 'Create account' : 'Sign in';
  $('#auth-switch-copy').textContent = signup ? 'Already have an account?' : 'New to Monday?';
  $('#auth-switch').textContent = signup ? 'Sign in' : 'Create an account';
  $('#auth-error').textContent = '';
}

$('#auth-switch').addEventListener('click', () => setAuthMode(state.authMode === 'login' ? 'signup' : 'login'));
$('#auth-form').addEventListener('submit', async (event) => {
  event.preventDefault(); $('#auth-error').textContent = '';
  const email = $('#email-input').value.trim(); const password = $('#password-input').value;
  try {
    if (state.authMode === 'signup') {
      await api('/signup', { method: 'POST', body: JSON.stringify({ name: $('#name-input').value.trim(), email, password }) });
      showToast('Account created. Welcome aboard!');
    }
    const form = new URLSearchParams({ username: email, password });
    const result = await api('/login', { method: 'POST', body: form });
    state.token = result.access_token; localStorage.setItem('team-task-token', state.token);
    await enterApp();
  } catch (error) { $('#auth-error').textContent = error.message; }
});

function logout(showMessage = true) {
  state.token = null; state.user = null; localStorage.removeItem('team-task-token');
  $('#app-view').classList.add('hidden'); $('#auth-view').classList.remove('hidden');
  if (showMessage) showToast('You have been signed out.');
}
$('#logout-button').addEventListener('click', () => logout());

function initials(value) { return (value || 'A').trim().split(/[\s@]/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase() || 'A'; }
function formatDue(value) {
  if (!value) return 'No due date';
  const date = new Date(value); if (Number.isNaN(date.getTime())) return 'No due date';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
function dueIsOverdue(task) { return task.status !== 'done' && task.due_date && new Date(task.due_date) < new Date(new Date().toDateString()); }

async function enterApp() {
  $('#auth-view').classList.add('hidden'); $('#app-view').classList.remove('hidden');
  try {
    state.user = await api('/me');
    const [dashboard, tasks, projects] = await Promise.all([api('/dashboard'), api('/tasks'), api('/projects')]);
    state.tasks = tasks; state.projects = projects; render(dashboard);
  } catch (error) { if (state.token) showToast(error.message); }
}

function render(dashboard) {
  const shortName = state.user.name || (state.user.email || 'Account').split('@')[0].replace(/[._-]/g, ' ');
  const name = shortName.replace(/\b\w/g, letter => letter.toUpperCase());
  $('#profile-name').textContent = name; $('#profile-email').textContent = state.user.email;
  $('#profile-avatar').textContent = initials(name); $('#top-avatar').textContent = initials(name);
  $('#today-label').textContent = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).toUpperCase();
  const hour = new Date().getHours();
  $('#page-title').innerHTML = `${hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'}<span class="wave">✳</span>`;
  $('#stat-total').textContent = dashboard.total_tasks; $('#stat-completed').textContent = dashboard.completed;
  $('#stat-pending').textContent = dashboard.pending; $('#stat-overdue').textContent = dashboard.overdue;
  $('#nav-count').textContent = dashboard.pending; $('#up-next-count').textContent = dashboard.pending;
  $('#all-task-count').textContent = state.tasks.length;
  const upcoming = state.tasks.filter(task => task.status !== 'done').slice(0, 4);
  $('#up-next-list').innerHTML = taskListMarkup(upcoming, 'You’re all caught up', 'A clear list is a lovely thing. Create a task when you’re ready.');
  renderAllTasks(); renderProjects(); renderProjectOptions();
}

function taskListMarkup(tasks, emptyTitle, emptyText) {
  if (!tasks.length) return `<div class="empty-state"><div class="empty-icon">✳</div><b>${emptyTitle}</b><p>${emptyText}</p><button class="button button-secondary" data-action="new-task">＋ Add a task</button></div>`;
  return tasks.map(task => `<div class="task-row"><button class="task-check ${task.status === 'done' ? 'is-done' : ''}" data-action="toggle-task" data-id="${task.id}" aria-label="${task.status === 'done' ? 'Mark as in progress' : 'Mark complete'}">${task.status === 'done' ? '✓' : ''}</button><div class="task-main"><div class="task-title ${task.status === 'done' ? 'is-done' : ''}">${escapeHtml(task.title)}</div><div class="task-meta"><span class="task-project">${escapeHtml(task.project_name || 'Project')}</span>${task.description ? `<span>·</span><span>${escapeHtml(task.description)}</span>` : ''}</div></div><span class="task-due ${dueIsOverdue(task) ? 'overdue' : ''}">${dueIsOverdue(task) ? 'Overdue · ' : ''}${formatDue(task.due_date)}</span><span class="status-pill ${task.status === 'done' ? 'status-done' : 'status-open'}">${task.status === 'done' ? 'Done' : 'In progress'}</span></div>`).join('');
}

function renderAllTasks() {
  const filter = $('#task-filter').value;
  const tasks = state.tasks.filter(task => filter === 'all' || (filter === 'done' ? task.status === 'done' : task.status !== 'done'));
  $('#all-task-list').innerHTML = taskListMarkup(tasks, 'No tasks here yet', 'Create a task and get the ball rolling.');
}

function projectCardMarkup(project, index) {
  const count = state.tasks.filter(task => task.project_id === project.id).length;
  const symbols = ['✳', '◈', '✦'];
  return `<article class="project-card"><div class="project-symbol color-${index % 3}">${symbols[index % 3]}</div><div><h3>${escapeHtml(project.name)}</h3><p>${count} ${count === 1 ? 'task' : 'tasks'} assigned to you</p></div></article>`;
}
function renderProjects() {
  const markup = state.projects.length ? state.projects.map(projectCardMarkup).join('') : '<div class="empty-state"><div class="empty-icon">◈</div><b>Your first project starts here</b><p>Give your team’s work a home.</p><button class="button button-secondary" data-action="new-project">＋ Create a project</button></div>';
  $('#project-list').innerHTML = markup; $('#all-project-list').innerHTML = markup;
}
function renderProjectOptions() {
  $('#task-project').innerHTML = state.projects.length ? state.projects.map(project => `<option value="${project.id}">${escapeHtml(project.name)}</option>`).join('') : '<option value="">Create a project first</option>';
}
function escapeHtml(value) { return String(value || '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]); }

async function refreshData() {
  const [dashboard, tasks, projects] = await Promise.all([api('/dashboard'), api('/tasks'), api('/projects')]);
  state.tasks = tasks; state.projects = projects; render(dashboard);
}

document.addEventListener('click', async event => {
  const nav = event.target.closest('[data-view]');
  if (nav) setView(nav.dataset.view);
  if (event.target.closest('[data-goto]')) setView(event.target.closest('[data-goto]').dataset.goto);
  const action = event.target.closest('[data-action]');
  if (!action) return;
  if (action.dataset.action === 'new-task') openModal('task');
  if (action.dataset.action === 'new-project') openModal('project');
  if (action.dataset.action === 'toggle-task') {
    const task = state.tasks.find(item => item.id === Number(action.dataset.id)); if (!task) return;
    action.disabled = true;
    try { await api(`/tasks/${task.id}`, { method: 'PATCH', body: JSON.stringify({ status: task.status === 'done' ? 'todo' : 'done' }) }); await refreshData(); showToast(task.status === 'done' ? 'Task moved back to your list.' : 'Task complete. Nicely done!'); }
    catch (error) { showToast(error.message); action.disabled = false; }
  }
});

function setView(view) {
  state.view = view;
  ['overview', 'tasks', 'projects'].forEach(name => $(`#${name}-view`).classList.toggle('hidden', name !== view));
  document.querySelectorAll('.nav-item').forEach(item => item.classList.toggle('active', item.dataset.view === view));
  const title = view === 'overview' ? 'Overview' : view === 'tasks' ? 'My tasks' : 'Projects';
  $('#breadcrumb-current').textContent = title;
  $('#page-title').innerHTML = view === 'overview' ? `${new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 17 ? 'Good afternoon' : 'Good evening'}<span class="wave">✳</span>` : `${title}<span class="wave">✳</span>`;
  $('#page-subtitle').textContent = view === 'overview' ? 'A clear view of what’s moving and what needs you.' : view === 'tasks' ? 'Everything on your plate, all in one place.' : 'A home for the work your team is building.';
  $('#new-task-button').classList.toggle('hidden', view === 'projects');
}

function openModal(mode) {
  state.modalMode = mode; $('#modal-error').textContent = '';
  const project = mode === 'project';
  $('#task-fields').classList.toggle('hidden', project); $('#project-fields').classList.toggle('hidden', !project);
  $('#modal-eyebrow').textContent = project ? 'GIVE IT A HOME' : 'LET’S GET STARTED';
  $('#modal-title').textContent = project ? 'Create a project' : 'Create a task';
  $('#modal-description').textContent = project ? 'Bring a new piece of work into your workspace.' : 'Give your next bit of good work a name.';
  $('#modal-submit-text').textContent = project ? 'Create project' : 'Create task';
  $('#task-title').required = !project; $('#task-project').required = !project; $('#project-name').required = project;
  if (!project && !state.projects.length) { closeModal(); showToast('Create a project before adding a task.'); openModal('project'); return; }
  $('#modal-backdrop').classList.remove('hidden');
  setTimeout(() => (project ? $('#project-name') : $('#task-title')).focus(), 50);
}
function closeModal() { $('#modal-backdrop').classList.add('hidden'); $('#create-form').reset(); }
$('#new-task-button').addEventListener('click', () => openModal('task'));
$('#new-project-button').addEventListener('click', () => openModal('project'));
$('#new-project-inline').addEventListener('click', () => openModal('project'));
$('#modal-close').addEventListener('click', closeModal);
$('#modal-backdrop').addEventListener('click', event => { if (event.target === $('#modal-backdrop')) closeModal(); });
document.addEventListener('keydown', event => { if (event.key === 'Escape') closeModal(); });
$('#task-filter').addEventListener('change', renderAllTasks);

$('#create-form').addEventListener('submit', async event => {
  event.preventDefault(); $('#modal-error').textContent = '';
  const submit = $('#create-form').querySelector('button[type="submit"]'); submit.disabled = true;
  try {
    if (state.modalMode === 'project') {
      await api('/projects', { method: 'POST', body: JSON.stringify({ name: $('#project-name').value.trim() }) });
      closeModal(); await refreshData(); showToast('Project created. Let’s make it happen!');
    } else {
      const due = $('#task-due').value;
      await api('/tasks', { method: 'POST', body: JSON.stringify({ title: $('#task-title').value.trim(), description: $('#task-description').value.trim(), project_id: Number($('#task-project').value), assigned_to: state.user.id, due_date: due ? new Date(`${due}T23:59:00`).toISOString() : null }) });
      closeModal(); await refreshData(); showToast('Task added to your list.');
    }
  } catch (error) { $('#modal-error').textContent = error.message; }
  finally { submit.disabled = false; }
});

if (state.token) enterApp();
