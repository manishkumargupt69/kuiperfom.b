const router = require("express").Router();
const { requestHandler } = require("../../../../shared/http/reqHandler");
const authService = require("../../../../auth/auth.service");
const itemWorkGroupService = require("./itemWorkGroup.service");
const {
    validateAddItemWorkGroupPayload,
    validateUpdateItemWorkGroupPayload,
} = require("./itemWorkGroup.validator");

const {
    fetchAllData,
    fetchById,
    softDeleteData,
} = require("../../../../shared/helpers/masterCreator")({ table: "MST_FLT_Item_Work_Group" });


router.all("*", authService.validate);

router.post("/search-itemWorkGroup", (req, res, next) => {
    req.body = req.body || {};
    req.body.filters = req.body.filters || {};
    req.body.filters.deleted = false;
    if (!req.body.include && !req.body.select) {
        req.body.include = { itemWorkGroup: true };
    }
    if (req.user.role !== "Super Admin") {
        req.body.clientId = [req.user.clientId , 1000];
        req.body.companyId = [req.headers['company'] ,""];
    }

    return requestHandler(fetchAllData)(req, res, next);
});

router.post("/details-itemWorkGroup/:id", (req, res, next) => {
    req.body = req.body || {};
    req.body.filters = req.body.filters || {};
    req.body.filters.deleted = false;
    if (!req.body.include && !req.body.select) {
        req.body.include = { itemWorkGroup: true };
    }

    if (req.user.role !== "Super Admin") {
        req.body.clientId = [req.user.clientId , 1000];
        req.body.companyId = [req.headers['company'] ,""];
    }

    return requestHandler(fetchById)(req, res, next);
});

router.post("/add-itemWorkGroup", requestHandler(async (req) => {
    validateAddItemWorkGroupPayload(req.body);
    req.body.companyId = req.headers["company"];
    req.body.createdBy = req.user?.name || "System";
    req.body.clientId = req.user?.clientId ?? 1000;
    req.body.createdByRole = req.user?.role;
    req.body.createdById = req.user?.id;
    return itemWorkGroupService.addItemWorkGroup(req.body);
}));

router.put("/update-itemWorkGroup/:id", requestHandler(async (req) => {
    if (req.body.id) {
        delete req.body.id;
    }

    validateUpdateItemWorkGroupPayload(req.body);
    req.body.clientId = req.user?.clientId ?? 1000;
    req.body.companyId = req.headers["company"];
    req.body.updateBy = req.user?.name || "System";
    req.body.requestedByRole = req.user?.role;
    return itemWorkGroupService.updateItemWorkGroup(req.params.id, req.body);
}));

router.delete("/delete-itemWorkGroup/:id?", requestHandler(softDeleteData));

module.exports = router;
