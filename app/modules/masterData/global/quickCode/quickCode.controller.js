const router = require('express').Router();
const {requestHandler} = require("../../../../shared/http/reqHandler");
const authService = require("../../../../auth/auth.service");
const prisma = require("../../../../shared/prisma/prisma");
const quickCodeService = require("./quickCode.service");
const AppError = require('../../../../shared/errors/AppError');

const {
    fetchAllData,
    fetchById,
    softDeleteData
} = require("../../../../shared/helpers/masterCreator")({table:'MST_GBL_GeneralCode'})


router.all('*',authService.validate , authService.authorizeRole);

router.post('/search-generalCode' , (req, res, next) => {
    if(req.user.role !== "Super Admin"){
        req.body.clientId = [req.user.clientId , 1000];
        req.body.companyId = [req.headers['company'] ,""];
        if(req.headers && req.headers['role']){
            req.body.roleId = req.headers['role'];
        }
    } else {
        req.body.clientId = 1000;
    }
    return requestHandler(fetchAllData)(req, res, next);
});

router.post('/details-generalCode/:id' ,  (req, res, next) => {
    if(req.user.role !== "Super Admin"){
        req.body.clientId = [req.user.clientId , 1000];
        req.body.companyId = [req.headers['company'] ,""];
        if(req.headers && req.headers['role']){
            req.body.roleId = req.headers['role'];
        }
    } else {
        req.body.clientId = 1000;
    }
    return requestHandler(fetchById)(req, res, next);
});

// Helper function to check for duplicates in Super Admin data
async function checkDuplicateInSuperAdmin(req, isUpdate = false) {
    const currentId = isUpdate ? req.params.id : undefined;

    if (req.user.role !== "Super Admin") {
        req.body.companyId = req.headers['company'];

        const duplicate = await prisma.MST_GBL_GeneralCode.findFirst({
            where: {
                codeType: req.body.codeType,
                codeValue: req.body.codeValue,
                clientId: 1000,
                deleted: false,
                ...(currentId && { id: { not: currentId } })
            }
        });

        if (duplicate) {
            throw AppError.badRequest(
                "This entry already exists in Super Admin data and cannot be duplicated by client."
            );
        }
    } else {
        const duplicate = await prisma.MST_GBL_GeneralCode.findFirst({
            where: {
                deleted:false,
                codeType: req.body.codeType,
                codeValue: req.body.codeValue,
                ...(currentId && { id: { not: currentId } })
            }
        });

        if (duplicate) {
            throw AppError.badRequest("Duplicate entry is not allowed.");
        }
    }
}

router.post('/add-generalCode', requestHandler(async (req, res, next) => {
    await checkDuplicateInSuperAdmin(req);
    const { body } = req;
    body.clientId = req.user.clientId;
    body.createdBy = req.user.name;
    body.createdById = req.user.id;
    body.createdByRole = req.user.role;
    return quickCodeService.addQuickCode(body);
}));

router.put('/update-generalCode/:id', requestHandler(async (req, res, next) => {
    await checkDuplicateInSuperAdmin(req , true);
    const { id } = req.params;
    const { body } = req;
    body.clientId = req.user.clientId;
    body.updateBy = req.user.id;
    body.updateAt = new Date();
    return quickCodeService.updateQuickCode(body,id);
}));

router.delete('/delete-generalCode/:id?', requestHandler(softDeleteData));

router.post('/upsert-alias', requestHandler(async (req, res, next) => {
    const { generalCodeId, aliasName, roleIds } = req.body;

    if (!generalCodeId || !aliasName) {
        throw AppError.badRequest('generalCodeId and aliasName are required');
    }

    const aliasPayload = {
        generalCodeId,
        aliasName,
        roleIds: roleIds || [],
        clientId: req.user.clientId,
        companyId: req.headers['company'],
        createdBy: req.user.name,
        createdById: req.user.id,
        createdByRole: req.user.role
    };

    return quickCodeService.upsertAlias(aliasPayload);
}));

module.exports = router;


