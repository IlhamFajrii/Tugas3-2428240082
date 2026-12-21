import { Router } from 'express';
import * as c from '../controllers/pelangganController.js';
import { auth, adminOnly } from '../middlewares/auth.js';

const router = Router();
router.get('/', c.getAll);
router.post('/', auth, c.create);
router.put('/:id', auth, c.update);
router.delete('/:id', auth, adminOnly, c.remove);
export default router;
