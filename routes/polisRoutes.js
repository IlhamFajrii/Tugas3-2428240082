import { Router } from 'express';
import * as c from '../controllers/polisController.js';
import { auth, adminOnly } from '../middlewares/auth.js';

const router = Router();
// GET publik supaya daftar polis bisa dilihat sebelum login.
router.get('/', c.getAll);
router.get('/:id', c.getById);
router.post('/', auth, c.create);
router.put('/:id', auth, c.update);
router.delete('/:id', auth, adminOnly, c.remove);
export default router;
