const router = require("express").Router();
const { requestHandler } = require("../../../../shared/http/reqHandler");
const authService = require("../../../../auth/auth.service");
const itemIncidentSubGroupService = require("./itemIncidentSubGroup.service");
const {
    validateAddItemIncidentSubGroupPayload,
    validateUpdateItemIncidentSubGroupPayload,
} = require("./itemIncidentSubGroup.validator");

const {
    fetchAllData,
    fetchById,
    softDeleteData,
} = require("../../../../shared/helpers/masterCreator")({ table: "MST_FLT_Item_Incident_Sub_Group" });

/**
 * @swagger
 * components:
 *   schemas:
 *     ItemIncidentSubGroup:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         itemIncidentGroupMasterId:
 *           type: string
 *           format: uuid
 *         itemIncidentSubGroupName:
 *           type: string
 *         description:
 *           type: string
 *           nullable: true
 *         isActive:
 *           type: boolean
 *       example:
 *         id: "subgroup-uuid-1"
 *         itemIncidentGroupMasterId: "group-uuid-1"
 *         itemIncidentSubGroupName: "Short Circuit"
 *         description: "Wiring short circuit issues"
 *         isActive: true
 *     ItemIncidentSubGroupCreate:
 *       type: object
 *       required:
 *         - itemIncidentGroupMasterId
 *         - itemIncidentSubGroupName
 *       properties:
 *         itemIncidentGroupMasterId:
 *           type: string
 *           format: uuid
 *         itemIncidentSubGroupName:
 *           type: string
 *         description:
 *           type: string
 *           nullable: true
 *         isActive:
 *           type: boolean
 *           default: true
 *       example:
 *         itemIncidentGroupMasterId: "group-uuid-1"
 *         itemIncidentSubGroupName: "Short Circuit"
 *         description: "Wiring short circuit issues"
 *         isActive: true
 *     ItemIncidentSubGroupUpdate:
 *       allOf:
 *         - $ref: '#/components/schemas/ItemIncidentSubGroupCreate'
 */

/**
 * @swagger
 * tags:
 *   - name: Item Incident Sub Group
 *     description: Item incident sub group management APIs
 */

/**
 * @swagger
 * paths:
 *   /itemIncidentSubGroup/search-itemIncidentSubGroup:
 *     post:
 *       summary: Get all item incident sub groups
 *       tags: [Item Incident Sub Group]
 *       security:
 *         - TokenAuth: []
 *         - CompanyHeader: []
 *         - RoleHeader: []
 *         - BranchHeader: []
 *       requestBody:
 *         required: true
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 page:
 *                   type: integer
 *                 limit:
 *                   type: integer
 *                 search:
 *                   type: object
 *                   additionalProperties: true
 *                 filters:
 *                   type: object
 *                   additionalProperties: true
 *       responses:
 *         200:
 *           description: List of item incident sub groups
 *   /itemIncidentSubGroup/details-itemIncidentSubGroup/{id}:
 *     post:
 *       summary: Get item incident sub group by ID
 *       tags: [Item Incident Sub Group]
 *       security:
 *         - TokenAuth: []
 *         - CompanyHeader: []
 *         - RoleHeader: []
 *         - BranchHeader: []
 *       parameters:
 *         - name: id
 *           in: path
 *           required: true
 *           schema:
 *             type: string
 *       responses:
 *         200:
 *           description: Item incident sub group details
 *   /itemIncidentSubGroup/add-itemIncidentSubGroup:
 *     post:
 *       summary: Add a new item incident sub group
 *       tags: [Item Incident Sub Group]
 *       security:
 *         - TokenAuth: []
 *         - CompanyHeader: []
 *         - RoleHeader: []
 *         - BranchHeader: []
 *       requestBody:
 *         required: true
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ItemIncidentSubGroupCreate'
 *       responses:
 *         200:
 *           description: Item incident sub group added successfully
 *   /itemIncidentSubGroup/update-itemIncidentSubGroup/{id}:
 *     put:
 *       summary: Update item incident sub group by ID
 *       tags: [Item Incident Sub Group]
 *       security:
 *         - TokenAuth: []
 *         - CompanyHeader: []
 *         - RoleHeader: []
 *         - BranchHeader: []
 *       parameters:
 *         - name: id
 *           in: path
 *           required: true
 *           schema:
 *             type: string
 *       requestBody:
 *         required: true
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ItemIncidentSubGroupUpdate'
 *       responses:
 *         200:
 *           description: Item incident sub group updated successfully
 *   /itemIncidentSubGroup/delete-itemIncidentSubGroup/{id}:
 *     delete:
 *       summary: Soft delete item incident sub group by ID
 *       tags: [Item Incident Sub Group]
 *       security:
 *         - TokenAuth: []
 *         - CompanyHeader: []
 *         - RoleHeader: []
 *         - BranchHeader: []
 *       parameters:
 *         - name: id
 *           in: path
 *           required: false
 *           schema:
 *             type: string
 *       responses:
 *         200:
 *           description: Item incident sub group deleted successfully
 */

router.all("*", authService.validate);

router.post("/search-itemIncidentSubGroup", (req, res, next) => {
    req.body = req.body || {};
    req.body.filters = req.body.filters || {};
    req.body.filters.deleted = false;
    if (req.user.role !== "Super Admin") {
        req.body.clientId = [req.user.clientId, 1000];
        req.body.companyId = [req.headers['company'], ""];
    }
    return requestHandler(fetchAllData)(req, res, next);
});

router.post("/details-itemIncidentSubGroup/:id", (req, res, next) => {
    req.body = req.body || {};
    req.body.filters = req.body.filters || {};
    req.body.filters.deleted = false;
    if (req.user.role !== "Super Admin") {
        req.body.clientId = [req.user.clientId, 1000];
        req.body.companyId = [req.headers['company'], ""];
    }
    return requestHandler(fetchById)(req, res, next);
});

router.post("/add-itemIncidentSubGroup", requestHandler(async (req) => {
    validateAddItemIncidentSubGroupPayload(req.body);
    req.body.companyId = req.headers["company"];
    req.body.createdBy = req.user?.name || "System";
    req.body.clientId = req.user?.clientId ?? 1000;
    req.body.createdByRole = req.user?.role;
    req.body.createdById = req.user?.id;
    return itemIncidentSubGroupService.addItemIncidentSubGroup(req.body);
}));

router.put("/update-itemIncidentSubGroup/:id", requestHandler(async (req) => {
    if (req.body.id) {
        delete req.body.id;
    }
    validateUpdateItemIncidentSubGroupPayload(req.body);
    req.body.clientId = req.user?.clientId ?? 1000;
    req.body.companyId = req.headers["company"];
    req.body.updateBy = req.user?.name || "System";
    req.body.requestedByRole = req.user?.role;
    return itemIncidentSubGroupService.updateItemIncidentSubGroup(req.params.id, req.body);
}));

router.delete("/delete-itemIncidentSubGroup/:id?", requestHandler(softDeleteData));

module.exports = router;
