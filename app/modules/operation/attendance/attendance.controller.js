const router = require('express').Router();
const { requestHandler, ok, created } = require('../../../shared/http/reqHandler');
const attendanceService = require('./attendance.service');

router.post(
    '/check-in',
    requestHandler(async (req) => {
        const payload = {
            ...req.body,
            userId: req.body.userId || req.user?.id,
        };
        const data = await attendanceService.checkIn(payload);
        return created({ data }, 'Check-in completed successfully');
    })
);

router.post(
    '/check-out',
    requestHandler(async (req) => {
        const payload = {
            ...req.body,
            userId: req.body.userId || req.user?.id,
        };
        const data = await attendanceService.checkOut(payload);
        return ok({ data }, 'Check-out completed successfully');
    })
);

router.get(
    '/',
    requestHandler(async (req) => {
        const data = await attendanceService.getAttendance(req.query);
        return ok({ data }, 'Attendance history retrieved successfully');
    })
);

module.exports = router;
