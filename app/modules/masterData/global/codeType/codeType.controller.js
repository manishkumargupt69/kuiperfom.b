const router = require('express').Router();
const {requestHandler} = require("../../../../shared/http/reqHandler");
const authService = require("../../../../auth/auth.service");
const AppError = require('../../../../shared/errors/AppError');
const prisma = require("../../../../shared/prisma/prisma");

const {
    fetchAllData,
    fetchById,
    addData,
    updateData,
    softDeleteData
} = require("../../../../shared/helpers/masterCreator")({table:'MST_GBL_Codetype'})

const assertUniqueCodeTypeKey = async ({ key, clientId, excludeId }) => {
    const normalizedKey = String(key || "").trim();
    if (!normalizedKey) throw AppError.badRequest("key is required");

    const duplicate = await prisma.MST_GBL_Codetype.findFirst({
        where: {
            key: { equals: normalizedKey, mode: "insensitive" },
            clientId,
            deleted: false,
            ...(excludeId ? { id: { not: excludeId } } : {}),
        },
        select: { id: true },
    });

    if (duplicate) {
        throw AppError.badRequest("Code type already exists");
    }
};


router.all('*',authService.validate);

router.post('/search-codeType' , (req, res, next) => {
    req.body.clientId = [req.user.clientId , 1000];
    return requestHandler(fetchAllData)(req, res, next);
});

router.post('/details-codeType/:id' , (req, res, next) => {
    req.body.clientId = [req.user.clientId , 1000];
    return requestHandler(fetchById)(req, res, next);
});

router.post('/add-codeType',  requestHandler(async (req) => {
    if(req.user.role !== "Super Admin"){
        throw AppError.forbidden("You are not authorized to perform this action");
    }
    req.body.key = String(req.body.key || "").trim();
    await assertUniqueCodeTypeKey({
        key: req.body.key,
        clientId: req.user?.clientId ?? 1000,
    });
    return addData(req);
}));

router.put('/update-codeType/:id', requestHandler(async (req) => {
    if (req.body.key !== undefined) {
        req.body.key = String(req.body.key || "").trim();
        const existing = await prisma.MST_GBL_Codetype.findUnique({
            where: { id: req.params.id },
            select: { clientId: true },
        });
        if (!existing) throw AppError.notFound("Code type not found");
        await assertUniqueCodeTypeKey({
            key: req.body.key,
            clientId: existing.clientId,
            excludeId: req.params.id,
        });
    }
    return updateData(req);
}));

router.delete('/delete-codeType/:id?',requestHandler(softDeleteData));

module.exports = router;


