const router = require('express').Router();
const {requestHandler} = require("../../../../../shared/http/reqHandler");
const authService = require("../../../../../auth/auth.service");
const AppError = require('../../../../../shared/errors/AppError');
const cityService = require("./city.service");
const prisma = require("../../../../../shared/prisma/prisma");
const { generateCityCode } = require("./city.businessValidator");


const {
    fetchAllData,
    fetchById,
    addData,
    updateData,
    softDeleteData
} = require("../../../../../shared/helpers/masterCreator")({table:'MST_ADM_GEO_City'})

const assertUniqueCityName = async ({
    name,
    excludeId,
}) => {
    const normalizedName = String(name || "").trim();
    if (!normalizedName) throw AppError.badRequest("name is required");

    const duplicate = await prisma.MST_ADM_GEO_City.findFirst({
        where: {
            name: { equals: normalizedName, mode: "insensitive" },
            deleted: false,
            ...(excludeId ? { id: { not: excludeId } } : {}),
        },
        select: { id: true },
    });

    if (duplicate) {
        throw AppError.badRequest("City name already exists");
    }
};


router.all('*',authService.validate);

router.post('/search-city' ,  (req, res, next) => {
    req.body.filters = req.body.filters || {};
    req.body.filters.isActive = req.body.filters.isActive ?? req.body.isActive ?? true;
    if(req.user.role !== "Super Admin"){
        req.body.clientId = [req.user.clientId , 1000];
        req.body.companyId = [req.headers['company'] ,""];
    }
    return requestHandler(fetchAllData)(req, res, next);
});

router.post('/details-city/:id' ,  (req, res, next) => {
    req.body.filters = req.body.filters || {};
    req.body.filters.isActive = req.body.filters.isActive ?? req.body.isActive ?? true;
    if(req.user.role !== "Super Admin"){
        req.body.clientId = [req.user.clientId , 1000];
        req.body.companyId = [req.headers['company'] ,""];
    }
    return requestHandler(fetchById)(req, res, next);
});

router.post('/add-city', requestHandler(async (req) => {
    if(req.user.role !== "Super Admin"){
        req.body.companyId = req.headers['company'];
    }
    req.body.name = String(req.body.name || "").trim();
    await assertUniqueCityName({
        name: req.body.name,
    });

    if (req.body.stateId && req.body.name) {
        const state = await prisma.MST_ADM_GEO_State.findUnique({
            where: { id: req.body.stateId },
            select: { code: true }
        });
        if (state?.code) {
            req.body.cityCode = generateCityCode(req.body.name, state.code);
        }
    }

    return addData(req);
}));

router.put('/update-city/:id', requestHandler(async (req) => {
    const existing = await prisma.MST_ADM_GEO_City.findUnique({
        where: { id: req.params.id },
        select: {
            id: true,
            name: true,
            stateId: true,
            cityCode: true,
            countryId: true,
            clientId: true,
            companyId: true,
        },
    });
    if (!existing) throw AppError.notFound("City not found");

    if (req.body.name !== undefined) {
        req.body.name = String(req.body.name || "").trim();
    }

    await assertUniqueCityName({
        name: req.body.name ?? existing.name,
        excludeId: req.params.id,
    });

    const targetName = req.body.name ?? existing.name;
    const targetStateId = req.body.stateId ?? existing.stateId;

    if (!req.body.cityCode || req.body.name !== undefined || req.body.stateId !== undefined) {
        const state = await prisma.MST_ADM_GEO_State.findUnique({
            where: { id: targetStateId },
            select: { code: true }
        });
        if (state?.code) {
            req.body.cityCode = generateCityCode(targetName, state.code);
        }
    }

    return updateData(req);
}));

router.delete('/delete-city/:id?',requestHandler(softDeleteData));

router.post('/upsert-city-control', requestHandler(async (req) => {
    const {
        cityId,
        deliveryBranchId,
        pickupBranchId,
        hubId,
        salesOfficeId
    } = req.body;

    if (!cityId) {
        throw AppError.badRequest('cityId is required');
    }

    const cityControlPayload = {
        cityId,
        deliveryBranchId: deliveryBranchId || null,
        pickupBranchId:   pickupBranchId   || null,
        hubId:            hubId             || null,
        salesOfficeId:    salesOfficeId     || null,
        clientId:         req.user.clientId,
        companyId:        req.headers['company'],
        createdBy:        req.user.name,
        createdById:      req.user.id,
        createdByRole:    req.user.role
    };

    return cityService.upsertCityControl(cityControlPayload);
}));

module.exports = router;


