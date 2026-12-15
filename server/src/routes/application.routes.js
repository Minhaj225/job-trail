import { Router } from 'express';
import auth from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import {
  createSchema,
  updateSchema,
  statusSchema,
  idParamSchema,
  listQuerySchema,
} from '../validators/application.schema.js';
import * as controller from '../controllers/application.controller.js';

const router = Router();

router.use(auth); // every application route requires a valid access token + live session

router.get('/', validate({ query: listQuerySchema }), controller.listApplications);
router.post('/', validate({ body: createSchema }), controller.createApplication);
// Must be registered before '/:id', or "stats" would be treated as an id.
router.get('/stats', controller.getStats);
router.get('/:id', validate({ params: idParamSchema }), controller.getApplication);
router.patch(
  '/:id',
  validate({ params: idParamSchema, body: updateSchema }),
  controller.updateApplication,
);
router.patch(
  '/:id/status',
  validate({ params: idParamSchema, body: statusSchema }),
  controller.updateStatus,
);
router.delete('/:id', validate({ params: idParamSchema }), controller.deleteApplication);

export default router;
