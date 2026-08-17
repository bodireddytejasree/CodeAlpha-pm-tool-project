// seed.js
// Run with: npm run seed
// Populates sample users, a project, tasks across all three columns, and a
// comment, so the board isn't empty on first run. Only runs if users is empty.
// All sample accounts use the password: password123

const bcrypt = require('bcryptjs');
const store = require('./store');

const data = store.load();

if (data.users.length > 0) {
  console.log(`Users already exist (${data.users.length}) — skipping seed.`);
  process.exit(0);
}

const passwordHash = bcrypt.hashSync('password123', 10);

const users = [
  { name: 'Ava Chen', username: 'ava', email: 'ava@example.com' },
  { name: 'Marco Diaz', username: 'marco', email: 'marco@example.com' },
  { name: 'Priya Nair', username: 'priya', email: 'priya@example.com' }
];

const createdUsers = users.map((u) => {
  const id = store.nextId(data, 'users');
  const user = { id, ...u, password_hash: passwordHash, created_at: new Date().toISOString() };
  data.users.push(user);
  return user;
});

const [ava, marco, priya] = createdUsers;

// Project + members
const projectId = store.nextId(data, 'projects');
data.projects.push({
  id: projectId,
  name: 'Website Relaunch',
  description: 'Redesign and rebuild the marketing site.',
  owner_id: ava.id,
  created_at: new Date().toISOString()
});

[
  { user: ava, role: 'owner' },
  { user: marco, role: 'member' },
  { user: priya, role: 'member' }
].forEach(({ user, role }) => {
  const id = store.nextId(data, 'projectMembers');
  data.projectMembers.push({ id, project_id: projectId, user_id: user.id, role });
});

// Tasks across all three columns
function addTask(title, description, status, assignee, createdBy, minutesAgo) {
  const id = store.nextId(data, 'tasks');
  data.tasks.push({
    id,
    project_id: projectId,
    title,
    description,
    status,
    assignee_id: assignee ? assignee.id : null,
    created_by: createdBy.id,
    created_at: new Date(Date.now() - minutesAgo * 60000).toISOString()
  });
  return id;
}

const task1 = addTask('Design new homepage', 'Explore 2-3 layout directions.', 'in_progress', priya, ava, 200);
addTask('Set up CI/CD pipeline', 'Auto-deploy on merge to main.', 'todo', marco, ava, 180);
addTask('Write launch announcement', 'Draft blog post + social copy.', 'todo', null, ava, 150);
addTask('Audit current site content', 'List pages to keep/cut/rewrite.', 'done', ava, ava, 300);

// A comment on the in-progress task
const commentId = store.nextId(data, 'comments');
data.comments.push({
  id: commentId,
  task_id: task1,
  user_id: marco.id,
  content: 'Loving direction #2 — clean and fast to build.',
  created_at: new Date(Date.now() - 60 * 60000).toISOString()
});

// A notification for Priya about the comment
const notifId = store.nextId(data, 'notifications');
data.notifications.push({
  id: notifId,
  user_id: priya.id,
  type: 'new_comment',
  message: 'New comment on "Design new homepage".',
  project_id: projectId,
  task_id: task1,
  read: false,
  created_at: new Date(Date.now() - 60 * 60000).toISOString()
});

store.save(data);
console.log('Seeded 3 users, 1 project, 4 tasks, 1 comment, 1 notification.');
console.log('All sample accounts use the password: password123');
console.log('Sample emails: ava@example.com, marco@example.com, priya@example.com');
