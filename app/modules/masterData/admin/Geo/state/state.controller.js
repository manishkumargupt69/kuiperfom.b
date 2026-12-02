const router = require('express').Router();
const {requestHandler} = require("../../../../../shared/http/reqHandler");
const authService = require("../../../../../auth/auth.service");

const {
    fetchAllData,
    fetchById,
    addData,
    updateData,
    softDeleteData
} = require("../../../../../shared/helpers/masterCreator")({table: 'MST_ADM_GEO_State'})


router.all('*', authService.validate);

router.post('/search-state', (req, res, next) => {
    if(req.user.role !== "Super Admin"){
        req.body.clientId = [req.user.clientId , 1000];
        req.body.companyId = [req.headers['company'] ,""];
    }
    return requestHandler(fetchAllData)(req, res, next);
});

router.post('/details-state/:id',  (req, res, next) => {
    if(req.user.role !== "Super Admin"){
        req.body.clientId = [req.user.clientId , 1000];
        req.body.companyId = [req.headers['company'] ,""];
    }
    return requestHandler(fetchById)(req, res, next);
});

router.post('/add-state',(req, res, next) => {
    if(req.user.role !== "Super Admin"){
        req.body.companyId = req.headers['company'];
    }
    req.body.nameCode = req.body.name + " (" + req.body.code + ")";
    return requestHandler(addData)(req, res, next);
});

router.put('/update-state/:id', requestHandler(updateData));
router.delete('/delete-state/:id?', requestHandler(softDeleteData));

module.exports = router;

