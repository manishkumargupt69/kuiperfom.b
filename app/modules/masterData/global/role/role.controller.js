const router = require('express').Router();
const {requestHandler} = require("../../../../shared/http/reqHandler");
const authService = require("../../../../auth/auth.service");

const {
    fetchAllData,
    fetchById,
    addData,
    updateData,
    softDeleteData
} = require("../../../../shared/helpers/masterCreator")({table:'MST_GBL_Role'})


router.all('*',authService.validate);

router.post('/search-role' , (req, res, next) => {
    req.body.filters = req.body.filters || {};
    delete req.body._rawWhere;
    const hasExactRoleIdFilter = Boolean(req.body?.filters?.id);

    if(req.user.role !== "Super Admin") {
        req.body.clientId = req.user.clientId;
        if (!hasExactRoleIdFilter && !(req.body && req.body.filters && req.body.filters.companyId)) {
            req.body.companyId = req.headers['company'];
        }
    }
    return requestHandler(fetchAllData)(req, res, next);
});

router.post('/details-role/:id',  (req, res, next) => {
    req.body.clientId = req.user.clientId;
    if(req.user.role !== "Super Admin"){
        req.body.clientId = req.user.clientId;
        req.body.companyId = req.headers['company'];
    }
    return requestHandler(fetchById)(req, res, next);
});

router.post('/add-role', (req, res) => {
    if(req.user.role !== "Super Admin"){
        req.body.clientId = req.user.clientId;
        req.body.companyId = req.headers['company'];
    }else{
        req.body.clientId = req.user.clientId;
    }
    return requestHandler(addData)(req, res);
});

router.put('/update-role/:id',requestHandler(updateData));

router.delete('/delete-role/:id?',requestHandler(softDeleteData));

module.exports = router;
