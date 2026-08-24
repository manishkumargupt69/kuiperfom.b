const router = require("express").Router();
const { requestHandler } = require("../../../../shared/http/reqHandler");
const authService = require("../../../../auth/auth.service");
const itemIncidentGroupService = require("./itemIncidentGroup.service");
const {
    validateAddItemIncidentGroupPayload,
    validateUpdateItemIncidentGroupPayload,
} = require("./itemIncidentGroup.validator");

const {
    fetchAllData,
    fetchById,
    softDeleteData,
} = require("../../../../shared/helpers/masterCreator")({ table: "MST_FLT_Item_Incident_Group" });

/**
 * @swagger
 * components:
 *   schemas:
 *     ItemIncidentGroup:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         itemIncidentGroupName:
 *           type: string
 *         description:
 *           type: string
 *           nullable: true
 *         isActive:
 *           type: boolean
 *       example:
 *         id: "group-uuid-1"
 *         itemIncidentGroupName: "Electrical Failure"
 *         description: "Issues related to electrical lines and breakers"
 *         isActive: true
 *     ItemIncidentGroupCreate:
 *       type: object
 *       required:
 *         - itemIncidentGroupName
 *       properties:
 *         itemIncidentGroupName:
 *           type: string
 *         description:
 *           type: string
 *           nullable: true
 *         isActive:
 *           type: boolean
 *           default: true
 *       example:
 *         itemIncidentGroupName: "Electrical Failure"
 *         description: "Issues related to electrical lines and breakers"
 *         isActive: true
 *     ItemIncidentGroupUpdate:
 *       allOf:
 *         - $ref: '#/components/schemas/ItemIncidentGroupCreate'
 */

/**
 * @swagger
 * tags:
 *   - name: Item Incident Group
 *     description: Item incident group management APIs
 */

/**
 * @swagger
 * paths:
 *   /itemIncidentGroup/search-itemIncidentGroup:
 *     post:
 *       summary: Get all item incident groups
 *       tags: [Item Incident Group]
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
 *           description: List of item incident groups
 *   /itemIncidentGroup/details-itemIncidentGroup/{id}:
 *     post:
 *       summary: Get item incident group by ID
 *       tags: [Item Incident Group]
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
 *           description: Item incident group details
 *   /itemIncidentGroup/add-itemIncidentGroup:
 *     post:
 *       summary: Add a new item incident group
 *       tags: [Item Incident Group]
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
 *               $ref: '#/components/schemas/ItemIncidentGroupCreate'
 *       responses:
 *         200:
 *           description: Item incident group added successfully
 *   /itemIncidentGroup/update-itemIncidentGroup/{id}:
 *     put:
 *       summary: Update item incident group by ID
 *       tags: [Item Incident Group]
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
 *               $ref: '#/components/schemas/ItemIncidentGroupUpdate'
 *       responses:
 *         200:
 *           description: Item incident group updated successfully
 *   /itemIncidentGroup/delete-itemIncidentGroup/{id}:
 *     delete:
 *       summary: Soft delete item incident group by ID
 *       tags: [Item Incident Group]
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
 *           description: Item incident group deleted successfully
 */

router.all("*", authService.validate);

router.post("/search-itemIncidentGroup", (req, res, next) => {
    req.body = req.body || {};
    req.body.filters = req.body.filters || {};
    req.body.filters.deleted = false;
    if (req.user.role !== "Super Admin") {
        req.body.clientId = [req.user.clientId, 1000];
        req.body.companyId = [req.headers['company'], ""];
    }
    return requestHandler(fetchAllData)(req, res, next);
});

router.post("/details-itemIncidentGroup/:id", (req, res, next) => {
    req.body = req.body || {};
    req.body.filters = req.body.filters || {};
    req.body.filters.deleted = false;
    if (req.user.role !== "Super Admin") {
        req.body.clientId = [req.user.clientId, 1000];
        req.body.companyId = [req.headers['company'], ""];
    }
    return requestHandler(fetchById)(req, res, next);
});

router.post("/add-itemIncidentGroup", requestHandler(async (req) => {
    validateAddItemIncidentGroupPayload(req.body);
    req.body.companyId = req.headers["company"];
    req.body.createdBy = req.user?.name || "System";
    req.body.clientId = req.user?.clientId ?? 1000;
    req.body.createdByRole = req.user?.role;
    req.body.createdById = req.user?.id;
    return itemIncidentGroupService.addItemIncidentGroup(req.body);
}));

router.put("/update-itemIncidentGroup/:id", requestHandler(async (req) => {
    if (req.body.id) {
        delete req.body.id;
    }
    validateUpdateItemIncidentGroupPayload(req.body);
    req.body.clientId = req.user?.clientId ?? 1000;
    req.body.companyId = req.headers["company"];
    req.body.updateBy = req.user?.name || "System";
    req.body.requestedByRole = req.user?.role;
    return itemIncidentGroupService.updateItemIncidentGroup(req.params.id, req.body);
}));

router.delete("/delete-itemIncidentGroup/:id?", requestHandler(softDeleteData));

module.exports = router;
