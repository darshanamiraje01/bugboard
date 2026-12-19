const svc = require('../services/projectService');
const asyncHandler = require('../utils/asyncHandler');

exports.create = asyncHandler(async (req, res) => {
  const data = await svc.create(req.user, req.body.name);
  res.status(201).json({ success: true, data });
});
exports.list = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await svc.listForUser(req.user._id) });
});
exports.getOne = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await svc.getOne(req.params.id, req.user._id) });
});
exports.addMember = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await svc.addMember(req.params.id, req.user, req.body.email) });
});