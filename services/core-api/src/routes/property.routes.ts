import { Router } from 'express';
import { PropertyController } from '../controllers/propertyController';
import { authenticate, requireRole } from '../middleware/auth';
import { db } from '../db/postgres';
import { v4 as uuidv4 } from 'uuid';

const router = Router();

router.get('/', PropertyController.listProperties);
router.get('/:id', PropertyController.getPropertyById);
router.get('/:propertyId/availability', PropertyController.checkPropertyAvailability);
router.post('/', authenticate, requireRole('PROPERTY_MANAGER', 'PLATFORM_ADMINISTRATOR'), PropertyController.createProperty);

export default router;
