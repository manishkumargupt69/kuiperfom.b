const router = require('express').Router();
const {requestHandler} = require("../../../../shared/http/reqHandler");
const authService = require("../../../../auth/auth.service");
const roleComponentService = require("./roleComponent.service");

const {
    fetchById,
    deleteData
} = require("../../../../shared/helpers/masterCreator")({table:'MST_GBL_Role_Menu'})


router.all('*',authService.validate);

router.post('/details-roleComponent/:id' , requestHandler(fetchById));

router.delete('/delete-roleComponent/:id?',requestHandler(deleteData));

router.post('/search-roleComponent/:roleId?', requestHandler(async (req) => {
    const roleId = req.params.roleId;
    const grantingRoleId = req.user.role === 'Super Admin' ? null : req.headers['role'];
    return {
        message: "Role components fetched successfully",
        data: await roleComponentService.getRoleComponents(req.prisma, roleId, grantingRoleId)
    };
}));

router.post('/save-roleComponent', requestHandler(async (req) => {
    const roleComponentPayload = req.body;

    if (!roleComponentPayload || !roleComponentPayload.roleId || !Array.isArray(roleComponentPayload.components)) {
        throw AppError.badRequest('Invalid request');
    }

    const userInfo = {
        ...req.user,
        grantingRoleId: req.user.role === 'Super Admin' ? null : req.headers['role']
    };

    return {
        message: "Role component mapping saved successfully",
        data: await roleComponentService.saveRoleComponent(req.prisma, roleComponentPayload, userInfo),
    };
}));

module.exports = router;
