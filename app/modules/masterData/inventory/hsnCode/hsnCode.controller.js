const router = require('express').Router();
const {requestHandler} = require("../../../../shared/http/reqHandler");
const authService = require("../../../../auth/auth.service");

const {
    fetchAllData,
    fetchById,
    addData,
    updateData,
    softDeleteData
} = require("../../../../shared/helpers/masterCreator")({table:'MST_INV_HsnCode'})

const normalizeHsnCodeSearchFilters = (body = {}) => {
    const filters = body.filters;
    const hsnSacCodeFilter = filters?.hsnSacCode;

    if (!hsnSacCodeFilter || typeof hsnSacCodeFilter !== 'object' || Array.isArray(hsnSacCodeFilter)) {
        return;
    }

    const keyword = hsnSacCodeFilter.contains;
    if (keyword === undefined || keyword === null || String(keyword).trim() === '') {
        return;
    }

    const { contains, ...remainingHsnSacCodeFilter } = hsnSacCodeFilter;

    body.filters = { ...filters };
    if (Object.keys(remainingHsnSacCodeFilter).length) {
        body.filters.hsnSacCode = remainingHsnSacCodeFilter;
    } else {
        delete body.filters.hsnSacCode;
    }

    body._rawWhere = {
        ...(body._rawWhere || {}),
        OR: [
            ...((body._rawWhere && Array.isArray(body._rawWhere.OR)) ? body._rawWhere.OR : []),
            { hsnSacCode: { contains: String(contains).trim(), mode: 'insensitive' } },
            { description: { contains: String(contains).trim(), mode: 'insensitive' } }
        ]
    };
};


router.all('*',authService.validate);

router.post('/search-hsnCode' ,   (req, res, next) => {
    normalizeHsnCodeSearchFilters(req.body);
    if(req.user.role !== "Super Admin"){
        req.body.clientId = [req.user.clientId , 1000];
        req.body.companyId = [req.headers['company'] ,""];
    }
    return requestHandler(fetchAllData)(req, res, next);
});

router.post('/details-hsnCode/:id' , (req, res, next) => {
    if(req.user.role !== "Super Admin"){
        req.body.clientId = [req.user.clientId , 1000];
        req.body.companyId = [req.headers['company'] ,""];
    }
    return requestHandler(fetchById)(req, res, next);
});

router.post('/add-hsnCode', (req, res, next) => {
    if(req.user.role !== "Super Admin"){
        req.body.companyId = req.headers['company'];
    }
    return requestHandler(addData)(req, res, next);
});

router.put('/update-hsnCode/:id',requestHandler(updateData));

router.delete('/delete-hsnCode/:id?',requestHandler(softDeleteData));

module.exports = router;

