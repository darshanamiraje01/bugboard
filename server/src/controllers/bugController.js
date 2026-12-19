const svc = require('../services/bugService');
const asyncHandler = require('../utils/asyncHandler');

const ok = (res, data, status = 200) => res.status(status).json({ success: true, data });

exports.create = asyncHandler(async (req, res) =>
  ok(res, await svc.create(req.params.projectId, req.user, req.body), 201));
exports.list = asyncHandler(async (req, res) =>
  ok(res, await svc.list(req.params.projectId, req.user, req.query)));
exports.similar = asyncHandler(async (req, res) =>
  ok(res, await svc.similar(req.params.projectId, req.user, req.query.title)));
exports.stats = asyncHandler(async (req, res) =>
  ok(res, await svc.stats(req.params.projectId, req.user)));
exports.getOne = asyncHandler(async (req, res) =>
  ok(res, await svc.getOne(req.params.id, req.user)));
exports.update = asyncHandler(async (req, res) =>
  ok(res, await svc.update(req.params.id, req.user, req.body)));
exports.activity = asyncHandler(async (req, res) =>
  ok(res, await svc.activity(req.params.id, req.user)));
exports.listComments = asyncHandler(async (req, res) =>
  ok(res, await svc.listComments(req.params.id, req.user)));
exports.addComment = asyncHandler(async (req, res) =>
  ok(res, await svc.addComment(req.params.id, req.user, req.body.text), 201));