const router = require('express').Router();
const { body, param, query } = require('express-validator');
const validate = require('../middleware/validate');
const auth = require('../middleware/auth');
const ctrl = require('../controllers/bugController');

const SEVERITY = ['Low', 'Medium', 'High', 'Critical'];
const STATUS = ['Open', 'In Progress', 'Resolved', 'Closed'];
const projectId = param('projectId').isMongoId().withMessage('Invalid project id');
const bugId = param('id').isMongoId().withMessage('Invalid bug id');

router.post(
  '/projects/:projectId/bugs',
  auth,
  [
    projectId,
    body('title').trim().notEmpty().withMessage('Title is required').isLength({ max: 140 }),
    body('description').optional().isString().isLength({ max: 4000 }),
    body('severity').optional().isIn(SEVERITY).withMessage(`Severity must be one of ${SEVERITY.join(', ')}`),
    body('assignee').optional({ values: 'null' }).isMongoId().withMessage('Invalid assignee id'),
  ],
  validate,
  ctrl.create
);

router.get(
  '/projects/:projectId/bugs',
  auth,
  [
    projectId,
    query('status').optional().isIn(STATUS),
    query('severity').optional().isIn(SEVERITY),
    query('assignee').optional().isMongoId(),
  ],
  validate,
  ctrl.list
);

router.get('/projects/:projectId/bugs/similar', auth, [projectId, query('title').optional().isString().isLength({ max: 140 })], validate, ctrl.similar);
router.get('/projects/:projectId/stats', auth, [projectId], validate, ctrl.stats);

router.get('/bugs/:id', auth, [bugId], validate, ctrl.getOne);
router.patch(
  '/bugs/:id',
  auth,
  [
    bugId,
    body('title').optional().trim().notEmpty().isLength({ max: 140 }),
    body('description').optional().isString().isLength({ max: 4000 }),
    body('severity').optional().isIn(SEVERITY),
    body('status').optional().isIn(STATUS),
    body('assignee').optional({ values: 'null' }).isMongoId(),
  ],
  validate,
  ctrl.update
);
router.get('/bugs/:id/activity', auth, [bugId], validate, ctrl.activity);
router.get('/bugs/:id/comments', auth, [bugId], validate, ctrl.listComments);
router.post('/bugs/:id/comments', auth, [bugId, body('text').trim().notEmpty().withMessage('Comment text is required')], validate, ctrl.addComment);

module.exports = router;