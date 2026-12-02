const router = require('express').Router();
const {requestHandler} = require("../../../../../shared/http/reqHandler");
const authService = require("../../../../../auth/auth.service");
const postalCodeService = require("./postalCode.service");
const AppError = require('../../../../../shared/errors/AppError');

const {
    fetchAllData,
    fetchById,
    softDeleteData
} = require("../../../../../shared/helpers/masterCreator")({table:'MST_OPS_GEO_PostalCode'})


router.all('*',authService.validate);

router.post('/search-postalCode' ,  (req, res, next) => {
    if(req.user.role !== "Super Admin"){
        req.body.clientId = [req.user.clientId , 1000];
        req.body.companyId = [req.headers['company'] ,""];
    }

    // `code` lives on MST_OPS_GEO_PostalCode_Area, not on the parent — move it to a nested filter
    const codeSearch = req.body.search?.code;
    if (codeSearch !== undefined) {
        delete req.body.search.code;
        if (!req.body.filters) req.body.filters = {};
        req.body.filters.area = {
            some: {
                code: { contains: codeSearch, mode: 'insensitive' },
            },
        };
    }

    req.body.include = { area: true, ...(req.body.include || {}) };

    return requestHandler(fetchAllData)(req, res, next);
});

router.post('/details-postalCode/:id' , (req, res, next) => {
    if(req.user.role !== "Super Admin"){
        req.body.clientId = [req.user.clientId , 1000];
        req.body.companyId = [req.headers['company'] ,""];
    }
    req.body.include = { area: true, ...(req.body.include || {}) };
    return requestHandler(fetchById)(req, res, next);
});

router.post('/add-postalCode', requestHandler(async (req, res) => {
    const {body} = req;
    if(req.user.role !== "Super Admin"){
        body.companyId = req.headers['company'];
    }
    body.createdBy = req.user.name;
    body.createdByRole = req.user.role;
    body.clientId = req.user.clientId;
    body.createdById = req.user.id;
    return postalCodeService.addPostalCode(body)
}));

router.put('/update-postalCode/:id', requestHandler(async (req, res) => {
    const {id} = req.params;
    const {body} = req;
    body.updateAt = new Date();
    body.updateBy = req.user.id;
    body.clientId = req.user.clientId;
    return postalCodeService.updatePostalCode(body,id)
}));


router.delete('/delete-postalCode/:id?',requestHandler(softDeleteData));

router.post('/upsert-postalCode-control', requestHandler(async (req) => {
    const {
        postalCodeId,
        deliveryBranchId,
        pickupBranchId,
        hubId,
        salesOfficeId,
    } = req.body;

    if (!postalCodeId) {
        throw AppError.badRequest('postalCodeId is required');
    }

    const postalCodeControlPayload = {
        postalCodeId,
        deliveryBranchId: deliveryBranchId || null,
        pickupBranchId:   pickupBranchId   || null,
        hubId:            hubId            || null,
        salesOfficeId:    salesOfficeId    || null,
        clientId:         req.user.clientId,
        companyId:        req.headers['company'],
        createdBy:        req.user.name,
        createdById:      req.user.id,
        createdByRole:    req.user.role
    };

    return postalCodeService.upsertPostalCodeControl(postalCodeControlPayload);
}));

module.exports = router;

