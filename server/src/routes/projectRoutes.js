const router = require('express').Router();
const { body, param } = require('express-validator');
const validate = require('../middleware/validate');
const auth = require('../middleware/auth');
const ctrl = require('../controllers/projectController');

router.use(auth); // every project route needs a logged-in user

router.post('/', [body('name').trim().notEmpty().withMessage('Project name is required')], validate, ctrl.create);
router.get('/', ctrl.list);
router.get('/:id', [param('id').isMongoId().withMessage('Invalid project id')], validate, ctrl.getOne);
router.post(
  '/:id/members',
  [
    param('id').isMongoId().withMessage('Invalid project id'),
    body('email').isEmail().withMessage('Valid email required').normalizeEmail(),
  ],
  validate,
  ctrl.addMember
);

module.exports = router;