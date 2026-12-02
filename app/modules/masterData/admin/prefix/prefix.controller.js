const router = require('express').Router();
const { requestHandler, ok, created } = require("../../../../shared/http/reqHandler");
const authService = require("../../../../auth/auth.service");
const AppError = require('../../../../shared/errors/AppError');
const prefixService = require('./prefix.service');

const {
    fetchAllData,
    fetchById,
    updateData,
    deleteData
} = require("../../../../shared/helpers/masterCreator")({ table: 'MST_ADM_DOC_Number' });


router.all('*', authService.validate);

router.post('/search-prefix', (req, res, next) => {
    req.body.clientId = req.user.clientId;
    return requestHandler(fetchAllData)(req, res, next);
});

router.post('/details-prefix/:id', requestHandler(fetchById));

router.post('/add-prefix', requestHandler(async (req) => {
        const prefixPayload = req.body;
        prefixPayload.companyId = req.headers['company'];
        prefixPayload.clientId = req.user?.clientId ?? prefixPayload.clientId;
        prefixPayload.createdBy = req.user?.name || prefixPayload.createdBy || 'System';
        prefixPayload.createdByRole = req.user?.role || prefixPayload.createdByRole;
        prefixPayload.createdById = req.user?.id || prefixPayload.createdById;

        const prefix = await prefixService.createPrefixMaster(prefixPayload);
        return created({ data: prefix });
}));

router.put('/update-prefix/:id', requestHandler(updateData));

router.post('/renew-prefix/:id', requestHandler(async (req) => {
    const updated = await prefixService.renewPrefixMaster(req.params.id, req.body);
    return ok({ data: updated });
}));

router.delete('/delete-prefix/:id?', requestHandler(deleteData));

module.exports = router;

