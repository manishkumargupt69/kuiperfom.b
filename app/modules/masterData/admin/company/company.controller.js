const router = require('express').Router();
const {requestHandler} = require("../../../../shared/http/reqHandler");
const authService = require("../../../../auth/auth.service");
const companyService = require("./company.service");
const AppError = require('../../../../shared/errors/AppError');

const {
    fetchAllData,
    fetchById,
    deleteData
} = require("../../../../shared/helpers/masterCreator")({table:'MST_ADM_Company'})


router.all('*',authService.validate);

router.post('/search-company', (req, res, next) => {
    if(req.user.role !== "Super Admin"){
        req.body.clientId = req.user.clientId;
    }
    return requestHandler(fetchAllData)(req, res, next);
});

router.post('/details-company/:id' , (req, res, next) => {
    if(req.user.role !== "Super Admin"){
        req.body.clientId = req.user.clientId;
    }
    return requestHandler(fetchById)(req, res, next);
});

router.post('/add-company', requestHandler(async (req) => {
    if (req.user?.role !== 'Client Admin' || req.user?.isAdmin !== true) {
        throw AppError.forbidden('Only Client Admin with isAdmin=true can create company');
    }
    const {body} = req;
    body.createdBy = req.user.name;
    body.createdByRole = req.user.role;
    body.clientId = req.user.clientId;
    body.createdById = req.user.id;
    return companyService.addCompany(body)
}));

router.put('/update-company/:id',  requestHandler(async (req) => {
    if (req.user?.role !== 'Client Admin' || req.user?.isAdmin !== true) {
        throw AppError.forbidden('Only Client Admin with isAdmin=true can update company');
    }
    const {body} = req;
    body.createdBy = req.user.name;
    body.createdByRole = req.user.role;
    body.clientId = req.user.clientId;
    body.createdById = req.user.id;
    return companyService.updateCompany(body, req.params.id)
}));

router.delete('/delete-company/:id?',requestHandler(deleteData));

module.exports = router;

