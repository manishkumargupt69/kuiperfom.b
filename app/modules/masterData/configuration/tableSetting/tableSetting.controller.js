const router = require('express').Router();
const {requestHandler} = require("../../../../shared/http/reqHandler");
const authService = require("../../../../auth/auth.service");
const tableSettingService = require("./tableSetting.service");
const {resolveLang} = require("../../../../../labels/label");

router.all('*', authService.validate);

router.post('/search-tableSetting', requestHandler(async (req) => {
    return tableSettingService.searchTableSettings(req.body, req.user);
}));

router.post('/get-effective-setting', requestHandler(async (req) => {
    const lang = resolveLang(req);
    const { tableName, targetRoleId } = req.body;
    const userId = req.user.id;
    const headerRoleId = req.headers['role'] || null;
    const headerCompanyId = req.headers['company'] || null;
    const effectiveTableSetting = await tableSettingService.getEffectiveTableSetting(
        tableName,
        userId,
        lang,
        targetRoleId,
        headerRoleId,
        headerCompanyId,
    );
    return {
        message: 'Table Setting get Successfully',
        data: effectiveTableSetting
    };
}));

router.post('/save-tableSetting', requestHandler(async (req) => {
    const { tableName, settings, targetRoleId } = req.body;
    const userId = req.user.id;
    const headerRoleId = req.headers['role'] || null;
    const headerCompanyId = req.headers['company'] || null;
    const savedTableSetting = await tableSettingService.saveTableSetting(
        tableName,
        userId,
        settings,
        targetRoleId,
        true,
        headerRoleId,
        headerCompanyId,
    );
    return {
        message: 'Table Setting save successfully',
        data: savedTableSetting
    };
}));

module.exports = router;
