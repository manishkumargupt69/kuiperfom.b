const router = require("express").Router();
const { requestHandler } = require("../../../../shared/http/reqHandler");
const authService = require("../../../../auth/auth.service");
const workItemService = require("./workItemDetailSkillMapping.service");

const {
    fetchAllData,
    fetchById,
    softDeleteData,
} = require("../../../../shared/helpers/masterCreator")({ table: "MST_FLT_Work_Item_Skill_Mapping_Detail" });


router.all("*", authService.validate);

router.post("/search-workItem", (req, res, next) => {
    if (req.user.role !== "Super Admin") {
        req.body.clientId = req.user.clientId;
        req.body.companyId = req.headers["company"];
    }
    return requestHandler(fetchAllData)(req, res, next);
});

router.post("/details-workItem/:id", (req, res, next) => {
    if (req.user.role !== "Super Admin") {
        req.body.clientId = req.user.clientId;
        req.body.companyId = req.headers["company"];
    }
    return requestHandler(fetchById)(req, res, next);
});

router.post("/add-workItem", requestHandler(async (req) => {
  req.body.createdBy = req.user.name;
  req.body.createdById = req.user.id;
  req.body.createdByRole = req.user.role;
  req.body.clientId = req.user.clientId;
  req.body.companyId = req.headers['company'];
  return workItemService.addWorkItem(req);
}));

router.put("/update-workItem/:id", requestHandler(async (req) => {
  req.body.updateBy = req.user.id;
  req.body.updateAt = new Date();
  return workItemService.updateWorkItem(req);
}));

router.delete("/delete-workItem/:id", requestHandler(softDeleteData));

module.exports = router;