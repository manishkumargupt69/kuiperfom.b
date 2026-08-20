const router = require('express').Router();
const { requestHandler, ok, created } = require('../../../shared/http/reqHandler');
const incidentService = require('./incident.service');

router.post(
    '/',
    requestHandler(async (req) => {
        const payload = {
            ...req.body,
            reportedById: req.body.reportedById || req.user?.id,
        };
        const data = await incidentService.createIncident(payload);
        return created({ data }, 'Incident reported successfully');
    })
);

router.get(
    '/',
    requestHandler(async (req) => {
        const data = await incidentService.getIncidents(req.query);
        return ok({ data }, 'Incidents retrieved successfully');
    })
);

router.get(
    '/:id',
    requestHandler(async (req) => {
        const data = await incidentService.getIncidentById(req.params.id);
        return ok({ data }, 'Incident details retrieved successfully');
    })
);

router.patch(
    '/:id/status',
    requestHandler(async (req) => {
        const payload = {
            ...req.body,
            actionById: req.body.actionById || req.user?.id,
        };
        const data = await incidentService.updateIncidentStatus(req.params.id, payload);
        return ok({ data }, 'Incident status updated successfully');
    })
);

module.exports = router;
