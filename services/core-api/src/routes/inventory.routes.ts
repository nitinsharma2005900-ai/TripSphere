import { Router } from 'express';
import { InventoryController } from '../controllers/inventoryController';
import { authenticate, requireRole } from '../middleware/auth';

const router = Router();

router.post('/hold', authenticate, InventoryController.createHold);
router.post('/release', authenticate, InventoryController.releaseHold);
router.post('/sweep', authenticate, requireRole('PLATFORM_ADMINISTRATOR'), InventoryController.sweepExpired);

export default router;
