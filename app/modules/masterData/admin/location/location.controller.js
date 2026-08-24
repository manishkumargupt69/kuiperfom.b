const router = require('express').Router();
const {requestHandler} = require("../../../../shared/http/reqHandler");
const authService = require("../../../../auth/auth.service");
const locationService = require("./location.service");

const {
    fetchAllData,
    fetchById,
    deleteData
} = require("../../../../shared/helpers/masterCreator")({table:'MST_ADM_Branch'});


router.all('*',authService.validate);

router.post('/search-location',  (req, res, next) => {
    if(req.user.role !== "Super Admin"){
        req.body.clientId = req.user.clientId;
        req.body.companyId = req.headers['company'];
    }
    return requestHandler(fetchAllData)(req, res, next);
});

router.post('/details-location/:id',  (req, res, next) => {
    if(req.user.role !== "Super Admin"){
        req.body.clientId = req.user.clientId;
        req.body.companyId = req.headers['company'];
    }
    return requestHandler(fetchById)(req, res, next);
});

router.post('/add-location', requestHandler(async (req) => {
    const { body } = req;
    body.companyId = req.headers['company'];
    body.clientId = req.user.clientId;
    body.createdBy = req.user.name;
    body.createdById = req.user.id;
    body.createdByRole = req.user.role;
    return locationService.addLocation(body);
}));

router.put('/update-location/:id', requestHandler(async (req) => {
    const { id } = req.params;
    const { body } = req;
    body.companyId = req.headers['company'];
    body.clientId = req.user.clientId;
    body.updateBy = req.user.id;
    body.updateAt = new Date();
    return locationService.updateLocation(body, id);
}));

router.delete('/delete-location/:id?',requestHandler(deleteData));

module.exports = router;

