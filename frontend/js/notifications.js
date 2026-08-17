// notifications.js — notifications page (notifications.html)

async function loadNotifications() {
  const container = document.getElementById('notifications-container');

  if (!getUser()) {
    window.location.href = 'login.html?next=notifications.html';
    return;
  }

  try {
    const notifications = await apiRequest('/notifications');

    if (notifications.length === 0) {
      container.innerHTML = '<div class="empty-state">No notifications yet.</div>';
    } else {
      container.innerHTML = notifications.map(renderNotification).join('');
    }

    // Mark everything as read now that the user is viewing the page
    await apiRequest('/notifications/read-all', { method: 'POST' });
    updateNotifCount(0);
  } catch (err) {
    container.innerHTML = `<div class="empty-state">${err.message}</div>`;
  }
}

function renderNotification(n) {
  const link = n.task_id
    ? `task.html?id=${n.task_id}`
    : n.project_id
    ? `board.html?id=${n.project_id}`
    : '#';
  return `
    <a href="${link}" class="notif-item ${n.read ? '' : 'unread'}">
      <div>${escapeHtml(n.message)}</div>
      <div class="notif-meta">${timeAgo(n.created_at)}</div>
    </a>
  `;
}

document.addEventListener('DOMContentLoaded', loadNotifications);
