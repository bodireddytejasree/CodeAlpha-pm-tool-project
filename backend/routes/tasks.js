// routes/tasks.js
const express = require('express');
const store = require('../store');
const { requireAuth } = require('../middleware/auth');
const { shapeTask, isMember, buildNotification } = require('../utils');

const router = express.Router();

const VALID_STATUSES = ['todo', 'in_progress', 'done'];

function requireProjectMember(data, projectId, userId) {
  const project = data.projects.find((p) => p.id === projectId);
  if (!project) return { error: 'Project not found.', code: 404 };
  if (!isMember(data, projectId, userId)) {
    return { error: "You're not a member of this project.", code: 403 };
  }
  return { project };
}

// GET /api/projects/:projectId/tasks -> all tasks for a project (board view)
router.get('/projects/:projectId/tasks', requireAuth, (req, res) => {
  const data = store.load();
  const projectId = parseInt(req.params.projectId, 10);

  const check = requireProjectMember(data, projectId, req.user.id);
  if (check.error) return res.status(check.code).json({ error: check.error });

  const tasks = data.tasks
    .filter((t) => t.project_id === projectId)
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
    .map((t) => shapeTask(data, t));

  res.json(tasks);
});

// POST /api/projects/:projectId/tasks -> create a task
router.post('/projects/:projectId/tasks', requireAuth, (req, res) => {
  const data = store.load();
  const projectId = parseInt(req.params.projectId, 10);

  const check = requireProjectMember(data, projectId, req.user.id);
  if (check.error) return res.status(check.code).json({ error: check.error });

  const { title, description, assignee_id, status } = req.body;
  if (!title || !title.trim()) {
    return res.status(400).json({ error: 'Task title is required.' });
  }

  let assigneeId = null;
  if (assignee_id) {
    assigneeId = parseInt(assignee_id, 10);
    if (!isMember(data, projectId, assigneeId)) {
      return res.status(400).json({ error: 'Assignee must be a member of this project.' });
    }
  }

  const taskStatus = VALID_STATUSES.includes(status) ? status : 'todo';

  const id = store.nextId(data, 'tasks');
  const task = {
    id,
    project_id: projectId,
    title: title.trim(),
    description: (description || '').trim(),
    status: taskStatus,
    assignee_id: assigneeId,
    created_by: req.user.id,
    created_at: new Date().toISOString()
  };
  data.tasks.push(task);

  let notification = null;
  if (assigneeId && assigneeId !== req.user.id) {
    notification = buildNotification(data, {
      userId: assigneeId,
      type: 'task_assigned',
      message: `You were assigned to "${task.title}" in "${check.project.name}".`,
      projectId,
      taskId: id
    });
  }

  store.save(data);

  const shaped = shapeTask(data, task);
  const io = req.app.get('io');
  if (io) {
    io.to(`project:${projectId}`).emit('task:created', shaped);
    if (notification) io.to(`user:${assigneeId}`).emit('notification:new', notification);
  }

  res.status(201).json(shaped);
});

// GET /api/tasks/:id -> task detail + comments
router.get('/tasks/:id', requireAuth, (req, res) => {
  const data = store.load();
  const task = data.tasks.find((t) => t.id === parseInt(req.params.id, 10));
  if (!task) return res.status(404).json({ error: 'Task not found.' });

  if (!isMember(data, task.project_id, req.user.id)) {
    return res.status(403).json({ error: "You're not a member of this project." });
  }

  const { shapeComment } = require('../utils');
  const comments = data.comments
    .filter((c) => c.task_id === task.id)
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
    .map((c) => shapeComment(data, c));

  res.json({ ...shapeTask(data, task), comments });
});

// PATCH /api/tasks/:id -> update title/description/status/assignee
router.patch('/tasks/:id', requireAuth, (req, res) => {
  const data = store.load();
  const task = data.tasks.find((t) => t.id === parseInt(req.params.id, 10));
  if (!task) return res.status(404).json({ error: 'Task not found.' });

  if (!isMember(data, task.project_id, req.user.id)) {
    return res.status(403).json({ error: "You're not a member of this project." });
  }

  const { title, description, status, assignee_id } = req.body;
  let notification = null;

  if (title !== undefined) {
    if (!title.trim()) return res.status(400).json({ error: "Title can't be empty." });
    task.title = title.trim();
  }
  if (description !== undefined) {
    task.description = description.trim();
  }
  if (status !== undefined) {
    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({ error: 'Invalid status.' });
    }
    task.status = status;
  }
  if (assignee_id !== undefined) {
    const newAssigneeId = assignee_id === null ? null : parseInt(assignee_id, 10);
    if (newAssigneeId !== null && !isMember(data, task.project_id, newAssigneeId)) {
      return res.status(400).json({ error: 'Assignee must be a member of this project.' });
    }
    if (newAssigneeId !== task.assignee_id && newAssigneeId && newAssigneeId !== req.user.id) {
      const project = data.projects.find((p) => p.id === task.project_id);
      notification = buildNotification(data, {
        userId: newAssigneeId,
        type: 'task_assigned',
        message: `You were assigned to "${task.title}" in "${project.name}".`,
        projectId: task.project_id,
        taskId: task.id
      });
    }
    task.assignee_id = newAssigneeId;
  }

  store.save(data);

  const shaped = shapeTask(data, task);
  const io = req.app.get('io');
  if (io) {
    io.to(`project:${task.project_id}`).emit('task:updated', shaped);
    if (notification) io.to(`user:${task.assignee_id}`).emit('notification:new', notification);
  }

  res.json(shaped);
});

// DELETE /api/tasks/:id -> delete a task
router.delete('/tasks/:id', requireAuth, (req, res) => {
  const data = store.load();
  const task = data.tasks.find((t) => t.id === parseInt(req.params.id, 10));
  if (!task) return res.status(404).json({ error: 'Task not found.' });

  if (!isMember(data, task.project_id, req.user.id)) {
    return res.status(403).json({ error: "You're not a member of this project." });
  }

  data.tasks = data.tasks.filter((t) => t.id !== task.id);
  data.comments = data.comments.filter((c) => c.task_id !== task.id);
  store.save(data);

  const io = req.app.get('io');
  if (io) io.to(`project:${task.project_id}`).emit('task:deleted', { id: task.id, project_id: task.project_id });

  res.json({ deleted: true });
});

// POST /api/tasks/:id/comments -> add a comment
router.post('/tasks/:id/comments', requireAuth, (req, res) => {
  const data = store.load();
  const task = data.tasks.find((t) => t.id === parseInt(req.params.id, 10));
  if (!task) return res.status(404).json({ error: 'Task not found.' });

  if (!isMember(data, task.project_id, req.user.id)) {
    return res.status(403).json({ error: "You're not a member of this project." });
  }

  const { content } = req.body;
  if (!content || !content.trim()) {
    return res.status(400).json({ error: "Comment can't be empty." });
  }

  const id = store.nextId(data, 'comments');
  const comment = {
    id,
    task_id: task.id,
    user_id: req.user.id,
    content: content.trim(),
    created_at: new Date().toISOString()
  };
  data.comments.push(comment);

  // Notify the assignee and the task creator (if they're not the commenter)
  const notifyIds = new Set();
  if (task.assignee_id && task.assignee_id !== req.user.id) notifyIds.add(task.assignee_id);
  if (task.created_by !== req.user.id) notifyIds.add(task.created_by);

  const notifications = [...notifyIds].map((userId) =>
    buildNotification(data, {
      userId,
      type: 'new_comment',
      message: `New comment on "${task.title}".`,
      projectId: task.project_id,
      taskId: task.id
    })
  );

  store.save(data);

  const { shapeComment } = require('../utils');
  const shapedComment = shapeComment(data, comment);

  const io = req.app.get('io');
  if (io) {
    io.to(`project:${task.project_id}`).emit('comment:created', { taskId: task.id, comment: shapedComment });
    notifications.forEach((n) => io.to(`user:${n.user_id}`).emit('notification:new', n));
  }

  res.status(201).json(shapedComment);
});

module.exports = router;
