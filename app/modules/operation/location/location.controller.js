const router = require('express').Router();
const { requestHandler, ok, created } = require('../../../shared/http/reqHandler');
const locationService = require('./location.service');

router.post(
    '/ping',
    requestHandler(async (req) => {
        const payload = {
            ...req.body,
            userId: req.body.userId || req.user?.id,
        };
        const data = await locationService.recordLocationPing(payload);
        return created({ data }, 'Location ping recorded successfully');
    })
);

router.get(
    '/history',
    requestHandler(async (req) => {
        const data = await locationService.getLocationHistory(req.query);
        return ok({ data }, 'Location history retrieved successfully');
    })
);

module.exports = router;
