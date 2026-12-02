const router = require('express').Router();
const {requestHandler} = require("../../../../shared/http/reqHandler");
const authService = require("../../../../auth/auth.service");
const componentService = require("./component.service");
const AppError = require("../../../../shared/errors/AppError");

const {
    fetchAllData,
    fetchById,
    softDeleteData
} = require("../../../../shared/helpers/masterCreator")({table:'MST_GBL_Menu'})

const isSuperAdmin = (user) => user?.role === 'Super Admin' || user?.isSuperAdmin === true;

const ensureSuperAdmin = (req) => {
    if (!isSuperAdmin(req.user)) {
        throw AppError.forbidden('Access denied. Only Super Admin can perform this action.');
    }
};

router.all('*',authService.validate);

router.post('/search-component' , (req, res, next) => {
    req.body.clientId = [req.user.clientId , 1000];
    return requestHandler(fetchAllData)(req, res, next);
});

router.post('/details-component/:id' , (req, res, next) => {
    req.body.clientId = [req.user.clientId , 1000];
    return requestHandler(fetchById)(req, res, next);
});

router.delete('/delete-component/:id?', requestHandler(async (req) => {
    ensureSuperAdmin(req);
    return softDeleteData(req);
}));

router.post('/add-component', requestHandler(async (req) => {
    ensureSuperAdmin(req);
    const componentPayload = req.body;
    return {
        message: "Component saved successfully",
        data: await componentService.addComponent(req.prisma, componentPayload, req.user),
    };
}));

router.put('/update-component/:id', requestHandler(async (req) => {
    ensureSuperAdmin(req);
    const id = req.params.id;
    const componentPayload = req.body;
    return {
        message: "Component updated successfully",
        data: await componentService.updateComponent(req.prisma, id, componentPayload, req.user),
    };
}));

module.exports = router;
