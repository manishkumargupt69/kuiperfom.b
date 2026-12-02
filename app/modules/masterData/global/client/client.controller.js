const router = require('express').Router();
const {requestHandler} = require("../../../../shared/http/reqHandler");
const authService = require('../../../../auth/auth.service');
const AppError = require('../../../../shared/errors/AppError');
const clientService = require('./client.service');
const prisma = require('../../../../shared/prisma/prisma');
const GCSUploader = require('../../../../shared/files/GCSUploader');
const { uploadImage } = require('../../../../shared/files/multerUploader');

const {
    fetchAllData,
    fetchById
} = require("../../../../shared/helpers/masterCreator")({table:'MST_GBL_Client'})


router.all('*',authService.validate);

router.post('/search-client', requestHandler(async (req) => {
    if (req.user.role !== "Super Admin") {
        req.body.clientId = req.user.clientId;
    }

    const result = await fetchAllData(req);
    const clients = result?.data?.data || [];

    if (!clients.length) {
        return result;
    }

    const clientIds = [...new Set(clients.map((item) => item.clientId).filter((item) => item !== undefined && item !== null))];
    const clientAdminRoles = await prisma.MST_GBL_Role.findMany({
        where: {
            clientId: { in: clientIds },
            roleName: 'Client Admin',
        },
        select: {
            id: true,
            clientId: true,
        },
    });

    const roleIdByClientId = new Map(clientAdminRoles.map((item) => [item.clientId, item.id]));

    result.data.data = clients.map((item) => ({
        ...item,
        clientAdminRoleId: roleIdByClientId.get(item.clientId) || null,
    }));

    return result;
}));

router.post('/details-client/:id' ,  (req, res, next) => {
    if(req.user.role !== "Super Admin"){
        req.body.clientId = req.user.clientId;
    }
    return requestHandler(fetchById)(req, res, next);
});

router.put('/update-client/:id', requestHandler(async (req) => {
    req.body.updatedById = req.user.id;
    return await clientService.updateClient(req.params.id, req.body, req.user);
}));

router.put('/active-inactive-client/:id', requestHandler(async (req) => {
    const { isActive, reason, remark } = req.body || {};

    if (typeof isActive !== 'boolean') {
        throw AppError.badRequest('isActive must be a boolean');
    }

    if (reason !== undefined && reason !== null && typeof reason !== 'string') {
        throw AppError.badRequest('reason must be a string');
    }

    if (remark !== undefined && remark !== null && typeof remark !== 'string') {
        throw AppError.badRequest('remark must be a string');
    }

    const updatedClient = await clientService.setClientActiveStatus(req.params.id, isActive, req.user, {
        reason,
        remark,
    });

    return {
        message: `Client ${isActive ? 'activated' : 'deactivated'} successfully`,
        data: updatedClient,
    };
}));

router.post('/active-inactive-history/:id', requestHandler(async (req) => {
    if (req.user.role !== "Super Admin") {
        throw AppError.forbidden("You don't have permission to view client active status history.");
    }

    return clientService.getClientActiveInactiveHistory(req.params.id, req.body || {});
}));

router.post('/add-Client', requestHandler(
    async (req) => {

        let {body} = req;
        body.createdById = req.user.id;

        if(req.user.role !== "Super Admin"){
            throw AppError.forbidden("You don't have permission to perform this action.");
        }
        if (!body.name || !body.email || !body.mobile) {
            throw AppError.badRequest("Name, email and mobile are required");
        }
        if (!body.email.match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)) {
            throw AppError.badRequest("Invalid email format");
        }
        return await clientService.addClient(body);
    }
));

router.put('/upload-logo/:id', uploadImage.single('file'), requestHandler(async (req) => {
    const client = await prisma.MST_GBL_Client.findUnique({
        where: { id: req.params.id },
        select: { id: true, logo: true },
    });

    if (!client) throw AppError.notFound('Client not found');

    const file = req.file;
    if (!file) throw AppError.badRequest('No file uploaded');

    const folder = `clients/${req.params.id}/logo`;
    const { gcsPath, signedUrl, publicUrl } = await GCSUploader.uploadToGCS(file.path, folder);

    if (!gcsPath || !publicUrl) throw AppError.internal('Failed to upload logo to GCS');

    await prisma.MST_GBL_Client.update({
        where: { id: req.params.id },
        data: { logo: gcsPath, updateBy: req.user.id, updateAt: new Date() },
    });

    return {
        message: 'Logo uploaded successfully',
        data: { gcsPath, signedUrl, publicUrl },
    };
}));

router.get('/logo-signed-url', requestHandler(async (req) => {
    const filePath = req.query.path;
    if (!filePath || filePath === 'null' || filePath === 'undefined') {
        throw AppError.badRequest('Missing file path');
    }

    const url = await GCSUploader.generateSignedUrl(filePath);
    return { data: { signedUrl: url } };
}));

module.exports = router;



