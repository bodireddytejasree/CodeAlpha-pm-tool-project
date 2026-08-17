// routes/projects.js
const express = require('express');
const store = require('../store');
const { requireAuth } = require('../middleware/auth');
const { shapeProject, isMember, isOwner, buildNotification, publicUser } = require('../utils');

const router = express.Router();

// GET /api/projects -> projects the current user is a member of
router.get('/', requireAuth, (req, res) => {
  const data = store.load();
  const memberProjectIds = data.projectMembers
    .filter((m) => m.user_id === req.user.id)
    .map((m) => m.project_id);

  const projects = data.projects
    .filter((p) => memberProjectIds.includes(p.id))
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .map((p) => shapeProject(data, p));

  res.json(projects);
});

// POST /api/projects  -> create a project; creator becomes the owner
router.post('/', requireAuth, (req, res) => {
  const { name, description } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'Project name is required.' });
  }

  const data = store.load();
  const id = store.nextId(data, 'projects');
  const project = {
    id,
    name: name.trim(),
    description: (description || '').trim(),
    owner_id: req.user.id,
    created_at: new Date().toISOString()
  };
  data.projects.push(project);

  const memberId = store.nextId(data, 'projectMembers');
  data.projectMembers.push({ id: memberId, project_id: id, user_id: req.user.id, role: 'owner' });

  store.save(data);
  res.status(201).json(shapeProject(data, project));
});

// GET /api/projects/:id -> project detail (must be a member)
router.get('/:id', requireAuth, (req, res) => {
  const data = store.load();
  const projectId = parseInt(req.params.id, 10);
  const project = data.projects.find((p) => p.id === projectId);

  if (!project) return res.status(404).json({ error: 'Project not found.' });
  if (!isMember(data, projectId, req.user.id)) {
    return res.status(403).json({ error: "You're not a member of this project." });
  }

  res.json(shapeProject(data, project));
});

// POST /api/projects/:id/members  { username }  -> add a member (owner only)
router.post('/:id/members', requireAuth, (req, res) => {
  const data = store.load();
  const projectId = parseInt(req.params.id, 10);
  const project = data.projects.find((p) => p.id === projectId);

  if (!project) return res.status(404).json({ error: 'Project not found.' });
  if (!isOwner(data, projectId, req.user.id)) {
    return res.status(403).json({ error: 'Only the project owner can add members.' });
  }

  const { username } = req.body;
  if (!username) return res.status(400).json({ error: 'Username is required.' });

  const targetUser = data.users.find((u) => u.username === username.trim().toLowerCase());
  if (!targetUser) return res.status(404).json({ error: 'No user found with that username.' });

  if (isMember(data, projectId, targetUser.id)) {
    return res.status(409).json({ error: 'That user is already a member.' });
  }

  const id = store.nextId(data, 'projectMembers');
  data.projectMembers.push({ id, project_id: projectId, user_id: targetUser.id, role: 'member' });

  const notification = buildNotification(data, {
    userId: targetUser.id,
    type: 'added_to_project',
    message: `You were added to the project "${project.name}".`,
    projectId
  });

  store.save(data);

  const io = req.app.get('io');
  if (io) {
    io.to(`project:${projectId}`).emit('member:added', { projectId, user: publicUser(targetUser) });
    io.to(`user:${targetUser.id}`).emit('notification:new', notification);
  }

  res.status(201).json(shapeProject(data, project));
});

// DELETE /api/projects/:id/members/:userId -> remove a member (owner only)
router.delete('/:id/members/:userId', requireAuth, (req, res) => {
  const data = store.load();
  const projectId = parseInt(req.params.id, 10);
  const targetUserId = parseInt(req.params.userId, 10);
  const project = data.projects.find((p) => p.id === projectId);

  if (!project) return res.status(404).json({ error: 'Project not found.' });
  if (!isOwner(data, projectId, req.user.id)) {
    return res.status(403).json({ error: 'Only the project owner can remove members.' });
  }
  if (targetUserId === req.user.id) {
    return res.status(400).json({ error: "The owner can't remove themselves." });
  }

  const before = data.projectMembers.length;
  data.projectMembers = data.projectMembers.filter(
    (m) => !(m.project_id === projectId && m.user_id === targetUserId)
  );
  if (data.projectMembers.length === before) {
    return res.status(404).json({ error: 'That user is not a member of this project.' });
  }

  store.save(data);

  const io = req.app.get('io');
  if (io) io.to(`project:${projectId}`).emit('member:removed', { projectId, userId: targetUserId });

  res.json(shapeProject(data, project));
});

module.exports = router;
