const router = require("express").Router();
const { requestHandler } = require("../../../../shared/http/reqHandler");
const authService = require("../../../../auth/auth.service");

const { fetchAllData, fetchById } = require("../../../../shared/helpers/masterCreator")({
    table: "ACT_TRN_Ledger",
});

router.all("*", authService.validate);

router.post("/search-account-ledger", (req, res, next) => {
    if (req.user.role !== "Super Admin") {
        req.body.clientId = req.user.clientId;
        req.body.companyId = req.headers["company"];
    }
    return requestHandler(fetchAllData)(req, res, next);
});

router.post("/details-account-ledger/:id", (req, res, next) => {
    if (req.user.role !== "Super Admin") {
        req.body.clientId = req.user.clientId;
        req.body.companyId = req.headers["company"];
    }

    return requestHandler(fetchById)(req, res, next);
});

module.exports = router;
