const Project = require('../models/Project');
const User = require('../models/User');
const AppError = require('../utils/AppError');

exports.assertAccess = async (projectId, userId) => {
  const project = await Project.findById(projectId);
  if (!project) throw new AppError('Project not found', 404);
  if (!project.members.some((m) => m.equals(userId))) {
    throw new AppError('You do not have access to this project', 403);
  }
  return project;
};

exports.create = (user, name) =>
  Project.create({ name, owner: user._id, members: [user._id] });

exports.listForUser = (userId) =>
  Project.find({ members: userId }).sort({ createdAt: -1 });

exports.getOne = async (projectId, userId) => {
  await exports.assertAccess(projectId, userId);
  return Project.findById(projectId)
    .populate('owner', 'name email')
    .populate('members', 'name email');
};

exports.addMember = async (projectId, user, email) => {
  const project = await exports.assertAccess(projectId, user._id);
  if (!project.owner.equals(user._id)) throw new AppError('Only the owner can add members', 403);
  const invitee = await User.findOne({ email });
  if (!invitee) throw new AppError('No user with that email', 404);
  await Project.updateOne({ _id: projectId }, { $addToSet: { members: invitee._id } });
  return exports.getOne(projectId, user._id);
};