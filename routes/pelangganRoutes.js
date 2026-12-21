import { Router } from 'express';
import * as c from '../controllers/pelangganController.js';
import { auth } from '../middlewares/auth.js';

const router = Router();
router.get('/', c.getAll);
router.post('/', auth, c.create);
export default router;
