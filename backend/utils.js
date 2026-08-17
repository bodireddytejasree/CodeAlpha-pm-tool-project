// utils.js
// Helpers shared across routes: shaping raw store data into API responses,
// checking project membership/ownership, and creating notifications.

function publicUser(user) {
  if (!user) return null;
  const { password_hash, ...rest } = user;
  return rest;
}

function getMembership(data, projectId, userId) {
  return data.projectMembers.find((m) => m.project_id === projectId && m.user_id === userId);
}

function isMember(data, projectId, userId) {
  return !!getMembership(data, projectId, userId);
}

function isOwner(data, projectId, userId) {
  const m = getMembership(data, projectId, userId);
  return !!m && m.role === 'owner';
}

function shapeProject(data, project) {
  const members = data.projectMembers
    .filter((m) => m.project_id === project.id)
    .map((m) => {
      const user = data.users.find((u) => u.id === m.user_id);
      return user ? { ...publicUser(user), role: m.role } : null;
    })
    .filter(Boolean);

  const taskCount = data.tasks.filter((t) => t.project_id === project.id).length;

  return { ...project, members, taskCount };
}

function shapeTask(data, task) {
  const assignee = task.assignee_id ? data.users.find((u) => u.id === task.assignee_id) : null;
  const creator = data.users.find((u) => u.id === task.created_by);
  const commentCount = data.comments.filter((c) => c.task_id === task.id).length;

  return {
    ...task,
    assignee: assignee ? { id: assignee.id, name: assignee.name, username: assignee.username } : null,
    creator: creator ? { id: creator.id, name: creator.name, username: creator.username } : null,
    commentCount
  };
}

function shapeComment(data, comment) {
  const author = data.users.find((u) => u.id === comment.user_id);
  return {
    id: comment.id,
    content: comment.content,
    created_at: comment.created_at,
    author: author ? { id: author.id, name: author.name, username: author.username } : null
  };
}

// Creates a notification for a user and returns the shaped record, so the
// caller can both save it to the store and emit it over the socket.
function buildNotification(data, { userId, type, message, projectId, taskId }) {
  const id = require('./store').nextId(data, 'notifications');
  const notification = {
    id,
    user_id: userId,
    type,
    message,
    project_id: projectId || null,
    task_id: taskId || null,
    read: false,
    created_at: new Date().toISOString()
  };
  data.notifications.push(notification);
  return notification;
}

module.exports = {
  publicUser,
  getMembership,
  isMember,
  isOwner,
  shapeProject,
  shapeTask,
  shapeComment,
  buildNotification
};
