const router = require('express').Router();
const {requestHandler} = require("../../../../shared/http/reqHandler");
const authService = require("../../../../auth/auth.service");

const {
    fetchAllData,
    fetchById,
    addData,
    updateData,
    softDeleteData
} = require("../../../../shared/helpers/masterCreator")({table:'MST_INV_Item_Sub_Group'})

router.all('*',authService.validate);

router.post('/search-itemSubGroup' , (req, res, next) => {
    if(req.user.role !== "Super Admin"){
        req.body.clientId = [req.user.clientId , 1000];
        req.body.companyId = [req.headers['company'] ,""];
    }
    return requestHandler(fetchAllData)(req, res, next);
});

router.post('/details-itemSubGroup/:id' ,  (req, res, next) => {
    if(req.user.role !== "Super Admin"){
        req.body.clientId = [req.user.clientId , 1000];
        req.body.companyId = [req.headers['company'] ,""];
    }
    return requestHandler(fetchById)(req, res, next);
});

router.post('/add-itemSubGroup', (req, res) => {
    req.body.companyId = req.headers['company'];
    return requestHandler(addData)(req, res);
});

router.put('/update-itemSubGroup/:id',requestHandler(updateData));

router.delete('/delete-itemSubGroup/:id?',requestHandler(softDeleteData));

module.exports = router;

