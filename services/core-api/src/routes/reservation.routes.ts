import { Router } from 'express';
import { ReservationController } from '../controllers/reservationController';
import { authenticate, requireBookingOwnership } from '../middleware/auth';

const router = Router();

router.post('/confirm', authenticate, ReservationController.confirmReservation);
router.get('/', authenticate, ReservationController.listReservations);
router.get('/voucher/:reference', authenticate, requireBookingOwnership, ReservationController.getVoucher);
router.get('/:id', authenticate, requireBookingOwnership, ReservationController.getReservationById);
router.post('/:id/cancel', authenticate, requireBookingOwnership, ReservationController.cancelReservation);

export default router;
