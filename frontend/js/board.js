// board.js — project board page (board.html)

const STATUSES = [
  { key: 'todo', label: 'To Do' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'done', label: 'Done' }
];

function getProjectIdFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return params.get('id');
}

let currentProject = null;
let currentTasks = [];

async function loadBoard() {
  const projectId = getProjectIdFromUrl();
  if (!projectId) {
    document.getElementById('board-header').innerHTML = '<div class="empty-state">No project specified.</div>';
    return;
  }
  if (!getUser()) {
    window.location.href = `login.html?next=${encodeURIComponent(window.location.pathname + window.location.search)}`;
    return;
  }

  try {
    const [project, tasks] = await Promise.all([
      apiRequest(`/projects/${projectId}`),
      apiRequest(`/projects/${projectId}/tasks`)
    ]);
    currentProject = project;
    currentTasks = tasks;
    renderHeader();
    renderColumns();
    setupRealtime(projectId);
  } catch (err) {
    document.getElementById('board-header').innerHTML = `<div class="empty-state">${err.message}</div>`;
  }
}

function isCurrentUserOwner() {
  const user = getUser();
  const me = currentProject.members.find((m) => m.id === user.id);
  return me && me.role === 'owner';
}

function renderHeader() {
  const header = document.getElementById('board-header');
  const avatars = currentProject.members
    .slice(0, 6)
    .map((m) => `<span class="avatar" title="${escapeHtml(m.name)}">${initials(m.name)}</span>`)
    .join('');

  header.innerHTML = `
    <div>
      <div class="board-title">${escapeHtml(currentProject.name)}</div>
      <div class="board-desc">${escapeHtml(currentProject.description || 'No description')}</div>
      <div class="member-avatars">${avatars}</div>
    </div>
    <div class="board-actions">
      <button class="secondary" id="members-btn">Members</button>
      <button id="add-task-btn">+ New Task</button>
    </div>
  `;

  document.getElementById('members-btn').addEventListener('click', openMembersModal);
  document.getElementById('add-task-btn').addEventListener('click', () => openTaskModal());
}

function renderColumns() {
  const container = document.getElementById('board-columns');
  container.innerHTML = STATUSES.map(
    (s) => `
    <div class="column" data-status="${s.key}">
      <div class="column-head"><span class="column-dot ${s.key}"></span> ${s.label}
        <span style="margin-left:auto; font-weight:400;">${currentTasks.filter((t) => t.status === s.key).length}</span>
      </div>
      <div class="column-tasks" data-status="${s.key}"></div>
    </div>
  `
  ).join('');

  currentTasks.forEach(renderTaskCard);
  setupDragAndDrop();
}

function renderTaskCard(task) {
  const columnTasks = document.querySelector(`.column-tasks[data-status="${task.status}"]`);
  if (!columnTasks) return;

  const existing = document.querySelector(`.task-card[data-task-id="${task.id}"]`);
  if (existing) existing.remove();

  const card = document.createElement('div');
  card.className = 'task-card';
  card.draggable = true;
  card.dataset.taskId = task.id;
  card.dataset.status = task.status;
  card.innerHTML = `
    <h4>${escapeHtml(task.title)}</h4>
    <div class="task-meta">
      <span class="assignee">
        ${task.assignee ? `<span class="avatar" style="width:20px;height:20px;font-size:10px;">${initials(task.assignee.name)}</span> ${escapeHtml(task.assignee.name)}` : 'Unassigned'}
      </span>
      <span class="comment-count">💬 ${task.commentCount}</span>
    </div>
  `;

  card.addEventListener('click', () => {
    window.location.href = `task.html?id=${task.id}`;
  });

  card.addEventListener('dragstart', (e) => {
    e.dataTransfer.setData('text/plain', task.id);
    setTimeout(() => card.classList.add('dragging'), 0);
  });
  card.addEventListener('dragend', () => card.classList.remove('dragging'));

  columnTasks.appendChild(card);
}

function setupDragAndDrop() {
  document.querySelectorAll('.column').forEach((column) => {
    column.addEventListener('dragover', (e) => {
      e.preventDefault();
      column.classList.add('drag-over');
    });
    column.addEventListener('dragleave', () => column.classList.remove('drag-over'));
    column.addEventListener('drop', async (e) => {
      e.preventDefault();
      column.classList.remove('drag-over');
      const taskId = e.dataTransfer.getData('text/plain');
      const newStatus = column.dataset.status;
      const task = currentTasks.find((t) => String(t.id) === String(taskId));
      if (!task || task.status === newStatus) return;

      // Optimistic UI update
      task.status = newStatus;
      renderTaskCard(task);
      refreshColumnCounts();

      try {
        await apiRequest(`/tasks/${taskId}`, {
          method: 'PATCH',
          body: JSON.stringify({ status: newStatus })
        });
      } catch (err) {
        alert(err.message);
        loadBoard();
      }
    });
  });
}

function refreshColumnCounts() {
  STATUSES.forEach((s) => {
    const head = document.querySelector(`.column[data-status="${s.key}"] .column-head span:last-child`);
    if (head) head.textContent = currentTasks.filter((t) => t.status === s.key).length;
  });
}

function openTaskModal() {
  const memberOptions = currentProject.members
    .map((m) => `<option value="${m.id}">${escapeHtml(m.name)}</option>`)
    .join('');

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `
    <div class="modal">
      <h2>New Task</h2>
      <div class="field">
        <label>Title</label>
        <input type="text" id="task-title" placeholder="e.g. Design new homepage" />
      </div>
      <div class="field">
        <label>Description (optional)</label>
        <textarea id="task-desc" rows="3"></textarea>
      </div>
      <div class="field">
        <label>Assign to</label>
        <select id="task-assignee">
          <option value="">Unassigned</option>
          ${memberOptions}
        </select>
      </div>
      <p id="task-error" class="error-msg"></p>
      <div class="modal-actions">
        <button class="secondary" id="cancel-task">Cancel</button>
        <button id="create-task">Create Task</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) overlay.remove();
  });
  document.getElementById('cancel-task').addEventListener('click', () => overlay.remove());

  document.getElementById('create-task').addEventListener('click', async () => {
    const title = document.getElementById('task-title').value.trim();
    const description = document.getElementById('task-desc').value.trim();
    const assignee_id = document.getElementById('task-assignee').value || null;
    const errorEl = document.getElementById('task-error');

    if (!title) {
      errorEl.textContent = 'Task title is required.';
      return;
    }

    try {
      await apiRequest(`/projects/${currentProject.id}/tasks`, {
        method: 'POST',
        body: JSON.stringify({ title, description, assignee_id })
      });
      overlay.remove();
      // The socket 'task:created' event will render the card for us.
    } catch (err) {
      errorEl.textContent = err.message;
    }
  });
}

function openMembersModal() {
  const owner = isCurrentUserOwner();
  const rows = currentProject.members
    .map(
      (m) => `
    <div class="member-list-item">
      <span><span class="avatar" style="width:26px;height:26px;font-size:11px;">${initials(m.name)}</span> ${escapeHtml(m.name)} <span style="color:var(--muted); font-size:12px;">@${escapeHtml(m.username)}${m.role === 'owner' ? ' · owner' : ''}</span></span>
      ${owner && m.role !== 'owner' ? `<button class="text-btn danger-remove" data-user-id="${m.id}" style="background:none;color:var(--danger);">Remove</button>` : ''}
    </div>
  `
    )
    .join('');

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `
    <div class="modal">
      <h2>Members</h2>
      <div id="member-rows">${rows}</div>
      ${
        owner
          ? `
        <div class="field" style="margin-top:16px;">
          <label>Add member by username</label>
          <input type="text" id="add-member-username" placeholder="username" />
        </div>
        <p id="member-error" class="error-msg"></p>
        <div class="modal-actions">
          <button class="secondary" id="close-members">Close</button>
          <button id="add-member-btn">Add</button>
        </div>
      `
          : `<div class="modal-actions"><button class="secondary" id="close-members">Close</button></div>`
      }
    </div>
  `;
  document.body.appendChild(overlay);

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) overlay.remove();
  });
  document.getElementById('close-members').addEventListener('click', () => overlay.remove());

  overlay.querySelectorAll('.danger-remove').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await apiRequest(`/projects/${currentProject.id}/members/${btn.dataset.userId}`, {
          method: 'DELETE'
        });
        overlay.remove();
        loadBoard();
      } catch (err) {
        alert(err.message);
      }
    });
  });

  if (owner) {
    document.getElementById('add-member-btn').addEventListener('click', async () => {
      const username = document.getElementById('add-member-username').value.trim();
      const errorEl = document.getElementById('member-error');
      if (!username) {
        errorEl.textContent = 'Enter a username.';
        return;
      }
      try {
        await apiRequest(`/projects/${currentProject.id}/members`, {
          method: 'POST',
          body: JSON.stringify({ username })
        });
        overlay.remove();
        loadBoard();
      } catch (err) {
        errorEl.textContent = err.message;
      }
    });
  }
}

function setupRealtime(projectId) {
  const s = getSocket();
  s.emit('project:join', projectId);

  s.off('task:created').on('task:created', (task) => {
    if (String(task.project_id) !== String(projectId)) return;
    if (currentTasks.some((t) => t.id === task.id)) return;
    currentTasks.push(task);
    renderTaskCard(task);
    refreshColumnCounts();
  });

  s.off('task:updated').on('task:updated', (task) => {
    if (String(task.project_id) !== String(projectId)) return;
    const idx = currentTasks.findIndex((t) => t.id === task.id);
    if (idx >= 0) currentTasks[idx] = task;
    else currentTasks.push(task);
    renderTaskCard(task);
    refreshColumnCounts();
  });

  s.off('task:deleted').on('task:deleted', ({ id, project_id }) => {
    if (String(project_id) !== String(projectId)) return;
    currentTasks = currentTasks.filter((t) => t.id !== id);
    const card = document.querySelector(`.task-card[data-task-id="${id}"]`);
    if (card) card.remove();
    refreshColumnCounts();
  });

  s.off('comment:created').on('comment:created', ({ taskId }) => {
    const task = currentTasks.find((t) => t.id === taskId);
    if (task) {
      task.commentCount += 1;
      renderTaskCard(task);
    }
  });

  s.off('member:added').on('member:added', () => loadBoard());
  s.off('member:removed').on('member:removed', () => loadBoard());

  window.addEventListener('beforeunload', () => s.emit('project:leave', projectId));
}

document.addEventListener('DOMContentLoaded', loadBoard);
