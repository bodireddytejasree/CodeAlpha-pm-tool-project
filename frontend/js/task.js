// task.js — single task detail page (task.html)

const STATUS_LABELS = { todo: 'To Do', in_progress: 'In Progress', done: 'Done' };

function getTaskIdFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return params.get('id');
}

let currentTask = null;
let currentProject = null;

async function loadTask() {
  const container = document.getElementById('task-container');
  const id = getTaskIdFromUrl();

  if (!id) {
    container.innerHTML = '<div class="empty-state">No task specified.</div>';
    return;
  }
  if (!getUser()) {
    window.location.href = `login.html?next=${encodeURIComponent(window.location.pathname + window.location.search)}`;
    return;
  }

  try {
    currentTask = await apiRequest(`/tasks/${id}`);
    currentProject = await apiRequest(`/projects/${currentTask.project_id}`);
    renderTask();
    renderComments();
    setupCommentForm();
    setupRealtime();
  } catch (err) {
    container.innerHTML = `<div class="empty-state">${err.message}</div>`;
  }
}

function renderTask() {
  const container = document.getElementById('task-container');
  const memberOptions = currentProject.members
    .map(
      (m) =>
        `<option value="${m.id}" ${currentTask.assignee_id === m.id ? 'selected' : ''}>${escapeHtml(m.name)}</option>`
    )
    .join('');

  container.innerHTML = `
    <div class="task-detail">
      <p><a href="board.html?id=${currentProject.id}">&larr; Back to ${escapeHtml(currentProject.name)}</a></p>
      <h1>${escapeHtml(currentTask.title)}</h1>
      <span class="status-badge ${currentTask.status}">${STATUS_LABELS[currentTask.status]}</span>
      <p style="color:var(--muted); margin-top:14px; white-space:pre-wrap;">${escapeHtml(currentTask.description || 'No description.')}</p>

      <div class="field-row">
        <div class="field">
          <label>Status</label>
          <select id="status-select">
            <option value="todo" ${currentTask.status === 'todo' ? 'selected' : ''}>To Do</option>
            <option value="in_progress" ${currentTask.status === 'in_progress' ? 'selected' : ''}>In Progress</option>
            <option value="done" ${currentTask.status === 'done' ? 'selected' : ''}>Done</option>
          </select>
        </div>
        <div class="field">
          <label>Assignee</label>
          <select id="assignee-select">
            <option value="">Unassigned</option>
            ${memberOptions}
          </select>
        </div>
      </div>
      <p style="font-size:12px; color:var(--muted);">
        Created by ${currentTask.creator ? escapeHtml(currentTask.creator.name) : 'Unknown'} · ${timeAgo(currentTask.created_at)}
      </p>
      <button class="danger" id="delete-task-btn" style="margin-top:10px;">Delete Task</button>
    </div>
  `;

  document.getElementById('status-select').addEventListener('change', async (e) => {
    try {
      await apiRequest(`/tasks/${currentTask.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: e.target.value })
      });
    } catch (err) {
      alert(err.message);
    }
  });

  document.getElementById('assignee-select').addEventListener('change', async (e) => {
    try {
      await apiRequest(`/tasks/${currentTask.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ assignee_id: e.target.value || null })
      });
    } catch (err) {
      alert(err.message);
    }
  });

  document.getElementById('delete-task-btn').addEventListener('click', async () => {
    if (!confirm('Delete this task? This cannot be undone.')) return;
    try {
      await apiRequest(`/tasks/${currentTask.id}`, { method: 'DELETE' });
      window.location.href = `board.html?id=${currentProject.id}`;
    } catch (err) {
      alert(err.message);
    }
  });
}

function renderComments() {
  const container = document.getElementById('comments-container');
  if (currentTask.comments.length === 0) {
    container.innerHTML = '<p style="color:var(--muted); font-size:14px;">No comments yet.</p>';
    return;
  }
  container.innerHTML = currentTask.comments.map(renderComment).join('');
}

function renderComment(comment) {
  const authorName = comment.author ? comment.author.name : 'Unknown user';
  return `
    <div class="comment">
      <span class="avatar">${initials(authorName)}</span>
      <div class="comment-body">
        <div class="comment-author">${escapeHtml(authorName)}</div>
        <div class="comment-text">${escapeHtml(comment.content)}</div>
        <div class="comment-meta">${timeAgo(comment.created_at)}</div>
      </div>
    </div>
  `;
}

function setupCommentForm() {
  const form = document.getElementById('comment-form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = document.getElementById('comment-input');
    const errorEl = document.getElementById('comment-error');
    const content = input.value.trim();
    errorEl.textContent = '';
    if (!content) return;

    try {
      await apiRequest(`/tasks/${currentTask.id}/comments`, {
        method: 'POST',
        body: JSON.stringify({ content })
      });
      input.value = '';
      // The socket 'comment:created' event will render the new comment for us.
    } catch (err) {
      errorEl.textContent = err.message;
    }
  });
}

function setupRealtime() {
  const s = getSocket();
  s.emit('project:join', currentProject.id);

  s.off('comment:created').on('comment:created', ({ taskId, comment }) => {
    if (String(taskId) !== String(currentTask.id)) return;
    currentTask.comments.push(comment);
    renderComments();
  });

  s.off('task:updated').on('task:updated', (task) => {
    if (task.id !== currentTask.id) return;
    currentTask = { ...currentTask, ...task };
    renderTask();
  });

  s.off('task:deleted').on('task:deleted', ({ id }) => {
    if (id !== currentTask.id) return;
    document.getElementById('task-container').innerHTML =
      '<div class="empty-state">This task was deleted.</div>';
  });

  window.addEventListener('beforeunload', () => s.emit('project:leave', currentProject.id));
}

document.addEventListener('DOMContentLoaded', loadTask);
