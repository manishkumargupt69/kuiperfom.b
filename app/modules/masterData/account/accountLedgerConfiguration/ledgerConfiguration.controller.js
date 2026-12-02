const router = require('express').Router();
const { requestHandler } = require("../../../../shared/http/reqHandler");
const authService = require("../../../../auth/auth.service");

const {
    fetchAllData,
    fetchById,
    addData,
    updateData,
    softDeleteData,
} = require("../../../../shared/helpers/masterCreator")({ table: 'MST_ACT_Ledger_Configuration' });

router.all('*', authService.validate);

router.post('/search-ledgerConfiguration', (req, res, next) => {
    if (req.user.role !== "Super Admin") {
        req.body.clientId = req.user.clientId;
        req.body.companyId = req.headers['company'];
    }
    return requestHandler(fetchAllData)(req, res, next);
});

router.post('/details-ledgerConfiguration/:id', (req, res, next) => {
    if (req.user.role !== "Super Admin") {
        req.body.clientId = req.user.clientId;
        req.body.companyId = req.headers['company'];
    }
    return requestHandler(fetchById)(req, res, next);
});

router.post('/add-ledgerConfiguration', (req, res) => {
    req.body.companyId = req.headers['company'];
    return requestHandler(addData)(req, res);
});

router.put('/update-ledgerConfiguration/:id', (req, res) => {
    req.body.companyId = req.headers['company'];
    return requestHandler(updateData)(req, res);
});
router.delete('/delete-ledgerConfiguration/:id?', requestHandler(softDeleteData));

module.exports = router;