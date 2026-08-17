// auth.js — used by register.html and login.html

function getNextUrl() {
  const params = new URLSearchParams(window.location.search);
  return params.get('next') || 'index.html';
}

function setupRegisterForm() {
  const form = document.getElementById('register-form');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const errorEl = document.getElementById('form-error');
    errorEl.textContent = '';

    const name = document.getElementById('name').value.trim();
    const username = document.getElementById('username').value.trim();
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;

    try {
      const { token, user } = await apiRequest('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name, username, email, password })
      });
      setSession(token, user);
      window.location.href = getNextUrl();
    } catch (err) {
      errorEl.textContent = err.message;
    }
  });
}

function setupLoginForm() {
  const form = document.getElementById('login-form');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const errorEl = document.getElementById('form-error');
    errorEl.textContent = '';

    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;

    try {
      const { token, user } = await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      });
      setSession(token, user);
      window.location.href = getNextUrl();
    } catch (err) {
      errorEl.textContent = err.message;
    }
  });
}

document.addEventListener('DOMContentLoaded', () => {
  setupRegisterForm();
  setupLoginForm();
});
