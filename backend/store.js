// store.js
// A tiny file-based "database" — pure JavaScript, no native compilation
// required. All data lives in backend/data/db.json.

const fs = require('fs');
const path = require('path');

const DB_FILE = path.join(__dirname, 'data', 'db.json');

function defaultData() {
  return {
    users: [],
    projects: [],
    projectMembers: [],
    tasks: [],
    comments: [],
    notifications: [],
    counters: {
      users: 0,
      projects: 0,
      projectMembers: 0,
      tasks: 0,
      comments: 0,
      notifications: 0
    }
  };
}

function load() {
  if (!fs.existsSync(DB_FILE)) {
    const initial = defaultData();
    fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2));
    return initial;
  }
  const raw = fs.readFileSync(DB_FILE, 'utf-8');
  return raw.trim() ? JSON.parse(raw) : defaultData();
}

function save(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

function nextId(data, collection) {
  data.counters[collection] += 1;
  return data.counters[collection];
}

module.exports = { load, save, nextId };
