const router = require('express').Router();
const { requestHandler, ok, created } = require('../../../shared/http/reqHandler');
const workRequestService = require('./workRequest.service');

router.post(
    '/',
    requestHandler(async (req) => {
        const payload = {
            ...req.body,
            createdById: req.body.createdById || req.user?.id,
        };
        const data = await workRequestService.createWorkRequest(payload);
        return created({ data }, 'Work request created successfully');
    })
);

router.get(
    '/',
    requestHandler(async (req) => {
        const data = await workRequestService.getWorkRequests(req.query);
        return ok({ data }, 'Work requests retrieved successfully');
    })
);

router.get(
    '/:id',
    requestHandler(async (req) => {
        const data = await workRequestService.getWorkRequestById(req.params.id);
        return ok({ data }, 'Work request details retrieved successfully');
    })
);

router.patch(
    '/:id/status',
    requestHandler(async (req) => {
        const payload = {
            ...req.body,
            actionById: req.body.actionById || req.user?.id,
        };
        const data = await workRequestService.updateWorkRequestStatus(req.params.id, payload);
        return ok({ data }, 'Work request updated successfully');
    })
);

module.exports = router;
