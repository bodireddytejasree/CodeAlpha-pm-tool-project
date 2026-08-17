// dashboard.js — project dashboard page (index.html)

async function loadProjects() {
  const grid = document.getElementById('project-grid');

  if (!getUser()) {
    grid.innerHTML = `<div class="empty-state">Please <a href="login.html">log in</a> to see your projects.</div>`;
    return;
  }

  try {
    const projects = await apiRequest('/projects');

    const newCard = `<div class="new-project-card" id="new-project-card">+ New Project</div>`;

    if (projects.length === 0) {
      grid.innerHTML = newCard;
    } else {
      grid.innerHTML =
        projects
          .map(
            (p) => `
        <a class="project-card" href="board.html?id=${p.id}">
          <h3>${escapeHtml(p.name)}</h3>
          <p>${escapeHtml(p.description || 'No description')}</p>
          <div class="meta">
            <span>${p.taskCount} task${p.taskCount === 1 ? '' : 's'}</span>
            <span>${p.members.length} member${p.members.length === 1 ? '' : 's'}</span>
          </div>
        </a>
      `
          )
          .join('') + newCard;
    }

    document.getElementById('new-project-card').addEventListener('click', openNewProjectModal);
  } catch (err) {
    grid.innerHTML = `<div class="empty-state">${err.message}</div>`;
  }
}

function openNewProjectModal() {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `
    <div class="modal">
      <h2>New Project</h2>
      <div class="field">
        <label>Project name</label>
        <input type="text" id="new-project-name" placeholder="e.g. Website Relaunch" />
      </div>
      <div class="field">
        <label>Description (optional)</label>
        <textarea id="new-project-desc" rows="3" placeholder="What's this project about?"></textarea>
      </div>
      <p id="new-project-error" class="error-msg"></p>
      <div class="modal-actions">
        <button class="secondary" id="cancel-new-project">Cancel</button>
        <button id="create-new-project">Create</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) overlay.remove();
  });
  document.getElementById('cancel-new-project').addEventListener('click', () => overlay.remove());

  document.getElementById('create-new-project').addEventListener('click', async () => {
    const name = document.getElementById('new-project-name').value.trim();
    const description = document.getElementById('new-project-desc').value.trim();
    const errorEl = document.getElementById('new-project-error');

    if (!name) {
      errorEl.textContent = 'Project name is required.';
      return;
    }

    try {
      const project = await apiRequest('/projects', {
        method: 'POST',
        body: JSON.stringify({ name, description })
      });
      window.location.href = `board.html?id=${project.id}`;
    } catch (err) {
      errorEl.textContent = err.message;
    }
  });
}

document.addEventListener('DOMContentLoaded', loadProjects);
