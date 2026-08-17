// api.js — shared helpers used by every page

const API_BASE = '/api';

function getToken() {
  return localStorage.getItem('token');
}

function getUser() {
  const raw = localStorage.getItem('user');
  return raw ? JSON.parse(raw) : null;
}

function setSession(token, user) {
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(user));
}

function clearSession() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
}

async function apiRequest(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.error || 'Something went wrong. Please try again.');
  }
  return data;
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str || '';
  return div.innerHTML;
}

function initials(name) {
  if (!name) return '?';
  return name.trim().split(/\s+/).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
}

function timeAgo(isoString) {
  const seconds = Math.floor((Date.now() - new Date(isoString).getTime()) / 1000);
  const units = [
    ['year', 31536000],
    ['month', 2592000],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60]
  ];
  for (const [name, secs] of units) {
    const value = Math.floor(seconds / secs);
    if (value >= 1) return `${value}${name[0]} ago`;
  }
  return 'just now';
}

// ---- Socket.IO connection (shared across pages) ----
// The socket.io client script is served automatically by the backend at
// /socket.io/socket.io.js — no separate frontend install needed.
let socket = null;

function getSocket() {
  if (socket) return socket;
  socket = io(); // connects to same origin
  const token = getToken();
  if (token) {
    socket.on('connect', () => socket.emit('auth', token));
  }
  return socket;
}

// ---- Header rendering (auth state + notification bell) ----

function renderHeaderAuth() {
  const slot = document.getElementById('auth-slot');
  if (!slot) return;
  const user = getUser();
  if (user) {
    slot.innerHTML = `
      <span class="notif-bell" id="notif-bell">
        🔔<span class="notif-count" id="notif-count" style="display:none;">0</span>
      </span>
      <button id="logout-btn" class="secondary">Log out</button>
    `;
    document.getElementById('logout-btn').addEventListener('click', () => {
      clearSession();
      window.location.href = 'index.html';
    });
    document.getElementById('notif-bell').addEventListener('click', () => {
      window.location.href = 'notifications.html';
    });
    setupNotificationBell();
  } else {
    slot.innerHTML = `<a href="login.html">Log in</a><a href="register.html">Sign up</a>`;
  }
}

async function setupNotificationBell() {
  try {
    const notifications = await apiRequest('/notifications');
    updateNotifCount(notifications.filter((n) => !n.read).length);
  } catch (err) {
    // silently ignore — bell just won't show a count
  }

  const s = getSocket();
  s.on('notification:new', () => {
    const badge = document.getElementById('notif-count');
    if (!badge) return;
    const current = parseInt(badge.textContent, 10) || 0;
    updateNotifCount(current + 1);
  });
}

function updateNotifCount(count) {
  const badge = document.getElementById('notif-count');
  if (!badge) return;
  badge.textContent = count;
  badge.style.display = count > 0 ? 'inline-block' : 'none';
}

document.addEventListener('DOMContentLoaded', renderHeaderAuth);
