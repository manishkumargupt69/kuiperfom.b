const router = require('express').Router();
const {requestHandler} = require("../../../../shared/http/reqHandler");
const authService = require("../../../../auth/auth.service");
const systemLevelService = require("./systemLevel.service");


router.all('*',authService.validate);

router.post('/search-systemLevel', requestHandler(async (req) => {
    return systemLevelService.searchSystemLevels(req.body, req.user, req.headers['company'], req);
}));

router.post('/details-systemLevel/:id', requestHandler(async (req) => {
    return systemLevelService.detailsSystemLevel(req.params.id, req.user, req.headers['company']);
}));

router.post('/add-systemLevel', requestHandler(async (req) => {
    return systemLevelService.addSystemLevel(req.body, req.user, req.headers['company']);
}));

router.put('/update-systemLevel/:id', requestHandler(async (req) => {
    return systemLevelService.updateSystemLevel(req.params.id, req.body, req.user, req.headers['company']);
}));

router.delete('/delete-systemLevel/:id?', requestHandler(async (req) => {
    return systemLevelService.deleteSystemLevel(req.params.id, req.user);
}));

module.exports = router;
