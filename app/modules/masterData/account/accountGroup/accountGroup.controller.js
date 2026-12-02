const router = require('express').Router();
const { requestHandler } = require('../../../../shared/http/reqHandler');
const authService = require('../../../../auth/auth.service');

const {
    fetchAllData,
    fetchById,
    addData,
    updateData,
    softDeleteData
} = require('../../../../shared/helpers/masterCreator')({ table: 'MST_ACT_AccountGroup' });


router.all('*', authService.validate);

router.post('/search-account-group', (req, res, next) => {
    if(req.user.role !== "Super Admin"){
        req.body.clientId = req.user.clientId;
        req.body.companyId = req.headers['company'];
    }
    return requestHandler(fetchAllData)(req, res, next);
});

router.post('/details-account-group/:id',  (req, res, next) => {
    if(req.user.role !== "Super Admin"){
        req.body.clientId = req.user.clientId;
        req.body.companyId = req.headers['company'];
    }
    return requestHandler(fetchById)(req, res, next);
});

router.post('/add-account-group', (req, res, next) => {
    req.body.companyId = req.headers['company'];
    return requestHandler(addData)(req, res, next);
});

router.put('/update-account-group/:id', requestHandler(updateData));

router.delete('/delete-account-group/:id?', requestHandler(softDeleteData));

module.exports = router;
