const router = require('express').Router();
const {requestHandler} = require("../../../../../shared/http/reqHandler");
const authService = require("../../../../../auth/auth.service");

const {
    fetchAllData,
    fetchById,
    addData,
    updateData,
    softDeleteData
} = require("../../../../../shared/helpers/masterCreator")({table: 'MST_ADM_GEO_Country',fieldsToTranslate:['name', 'currency', 'continent']});


router.all('*', authService.validate);

router.post('/search-country',  (req, res, next) => {
    if(req.user.role !== "Super Admin"){
        req.body.clientId = [req.user.clientId , 1000];
        req.body.companyId = [req.headers['company'] ,""];
    }
    return requestHandler(fetchAllData)(req, res, next);
});

router.post('/details-country/:id', (req, res, next) => {
    if(req.user.role !== "Super Admin"){
        req.body.clientId = [req.user.clientId , 1000];
        req.body.companyId = [req.headers['company'] ,""];
    }
    return requestHandler(fetchById)(req, res, next);
});


router.post('/add-country', (req, res) => {
    req.body.nameCode = req.body.name + " (" + req.body.code + ")";
    if(req.user.role !== "Super Admin"){
        req.body.companyId = req.headers['company'];
    }
    return requestHandler(addData)(req, res);
});

router.put('/update-country/:id', requestHandler(updateData));

router.delete('/delete-country/:id?', requestHandler(softDeleteData));

module.exports = router;


