const mongoose = require('mongoose');
const Bug = require('../models/Bug');
const Activity = require('../models/Activity');
const Comment = require('../models/Comment');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const projectService = require('./projectService');

const POPULATE = [
  { path: 'assignee', select: 'name email' },
  { path: 'reporter', select: 'name email' },
];

const isMember = (project, userId) => project.members.some((m) => m.equals(userId));

const nameOf = async (id) => {
  if (!id) return 'Unassigned';
  const u = await User.findById(id);
  return u ? u.name : 'Unknown';
};

const loadBugForUser = async (bugId, userId) => {
  const bug = await Bug.findById(bugId);
  if (!bug) throw new AppError('Bug not found', 404);
  const project = await projectService.assertAccess(bug.project, userId);
  return { bug, project };
};

exports.create = async (projectId, user, data) => {
  const project = await projectService.assertAccess(projectId, user._id);
  const { title, description, severity, assignee } = data;
  if (assignee && !isMember(project, assignee)) {
    throw new AppError('Assignee must be a project member', 400);
  }
  const bug = await Bug.create({
    title, description, severity,
    assignee: assignee || null,
    project: projectId,
    reporter: user._id,
  });
  await Activity.create({ bug: bug._id, actor: user._id, action: 'created', to: bug.title });
  return Bug.findById(bug._id).populate(POPULATE);
};

exports.list = async (projectId, user, { status, severity, assignee }) => {
  await projectService.assertAccess(projectId, user._id);
  const filter = { project: projectId };
  if (status) filter.status = status;
  if (severity) filter.severity = severity;
  if (assignee) filter.assignee = assignee;
  return Bug.find(filter).populate(POPULATE).sort({ createdAt: -1 });
};

exports.getOne = async (bugId, user) => {
  await loadBugForUser(bugId, user._id);
  return Bug.findById(bugId).populate(POPULATE);
};

exports.update = async (bugId, user, changes) => {
  const { bug, project } = await loadBugForUser(bugId, user._id);
  if (changes.assignee && !isMember(project, changes.assignee)) {
    throw new AppError('Assignee must be a project member', 400);
  }

  const logs = [];
  let edited = false;
  for (const field of ['status', 'severity']) {
    if (changes[field] !== undefined && changes[field] !== bug[field]) {
      logs.push({ action: `${field}_changed`, from: bug[field], to: changes[field] });
      bug[field] = changes[field];
    }
  }
  if (changes.assignee !== undefined) {
    const next = changes.assignee || null;
    if (String(next || '') !== String(bug.assignee || '')) {
      logs.push({
        action: 'assignee_changed',
        from: await nameOf(bug.assignee),
        to: await nameOf(next),
      });
      bug.assignee = next;
    }
  }
  for (const field of ['title', 'description']) {
    if (changes[field] !== undefined && changes[field] !== bug[field]) {
      bug[field] = changes[field];
      edited = true;
    }
  }
  if (edited) logs.push({ action: 'edited' });

  await bug.save(); // runs Mongoose validation (enums, required, maxlength)
  if (logs.length) {
    await Activity.insertMany(logs.map((l) => ({ ...l, bug: bug._id, actor: user._id })));
  }
  return Bug.findById(bug._id).populate(POPULATE);
};

exports.activity = async (bugId, user) => {
  await loadBugForUser(bugId, user._id);
  return Activity.find({ bug: bugId }).populate('actor', 'name').sort({ at: -1 });
};

exports.addComment = async (bugId, user, text) => {
  await loadBugForUser(bugId, user._id);
  const comment = await Comment.create({ bug: bugId, author: user._id, text });
  await Activity.create({ bug: bugId, actor: user._id, action: 'commented' });
  return Comment.findById(comment._id).populate('author', 'name');
};

exports.listComments = async (bugId, user) => {
  await loadBugForUser(bugId, user._id);
  return Comment.find({ bug: bugId }).populate('author', 'name').sort({ createdAt: 1 });
};

// Duplicate detection: MongoDB text index + relevance score
exports.similar = async (projectId, user, title) => {
  await projectService.assertAccess(projectId, user._id);
  const query = (title || '').trim();
  if (query.length < 3) return [];
  return Bug.find(
    { project: projectId, $text: { $search: query } },
    { score: { $meta: 'textScore' }, title: 1, status: 1, severity: 1 }
  )
    .sort({ score: { $meta: 'textScore' } })
    .limit(5);
};

exports.stats = async (projectId, user) => {
  await projectService.assertAccess(projectId, user._id);
  const [r] = await Bug.aggregate([
    { $match: { project: new mongoose.Types.ObjectId(projectId) } },
    {
      $facet: {
        bySeverity: [{ $group: { _id: '$severity', count: { $sum: 1 } } }],
        byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
        byAssignee: [
          { $group: { _id: '$assignee', count: { $sum: 1 } } },
          { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'user' } },
          {
            $project: {
              _id: 0,
              count: 1,
              name: { $ifNull: [{ $arrayElemAt: ['$user.name', 0] }, 'Unassigned'] },
            },
          },
          { $sort: { count: -1 } },
        ],
        total: [{ $count: 'n' }],
      },
    },
  ]);
  const label = ({ _id, count }) => ({ label: _id, count });
  return {
    total: r.total[0] ? r.total[0].n : 0,
    bySeverity: r.bySeverity.map(label),
    byStatus: r.byStatus.map(label),
    byAssignee: r.byAssignee,
  };
};