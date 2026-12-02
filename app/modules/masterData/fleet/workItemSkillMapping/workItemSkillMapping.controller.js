const router = require("express").Router();
const { requestHandler } = require("../../../../shared/http/reqHandler");
const authService = require("../../../../auth/auth.service");
const workItemSkillMapping = require("./workItemSkillMapping.service");
const {
    validateAddMaintenanceWorkGroupPayload,
    validateUpdateMaintenanceWorkGroupPayload,
} = require("./workItemSkillMapping.validator");

const {
    fetchAllData,
    fetchById,
    softDeleteData,
} = require("../../../../shared/helpers/masterCreator")({ table: "MST_FLT_Work_Item_Skill_Mapping_Header" });

router.all("*", authService.validate);

router.post("/search-workItemSkillMapping", (req, res, next) => {
    if (req.user.role !== "Super Admin") {
        req.body.clientId = req.user.clientId;
        req.body.companyId = req.headers["company"];
    }
    return requestHandler(fetchAllData)(req, res, next);
});

router.post("/details-workItemSkillMapping/:id", (req, res, next) => {
    if (req.user.role !== "Super Admin") {
        req.body.clientId = req.user.clientId;
        req.body.companyId = req.headers["company"];
    }
    return requestHandler(fetchById)(req, res, next);
});

router.post("/add-workItemSkillMapping", requestHandler(async (req) => {
    validateAddMaintenanceWorkGroupPayload(req.body);
    req.body.companyId = req.headers["company"];
    req.body.createdBy = req.user.name;
    req.body.clientId = req.user?.clientId ?? 1000;
    req.body.createdByRole = req.user.role;
    req.body.createdById = req.user.id;
    return workItemSkillMapping.addMaintenanceWorkGroup(req);
}));

router.put("/update-workItemSkillMapping/:id", requestHandler(async (req) => {

    validateUpdateMaintenanceWorkGroupPayload(req.body);
    req.body.clientId = req.user?.clientId ?? 1000;
    req.body.companyId = req.headers["company"];
    req.body.updateBy = req.user.name;
    req.body.requestedByRole = req.user.role;
    return workItemSkillMapping.updateMaintenanceWorkGroup(req);
}));

router.delete("/delete-workItemSkillMapping/:id?", requestHandler(softDeleteData));

module.exports = router;