const router = require("express").Router();
const { requestHandler } = require("../../../../shared/http/reqHandler");
const authService = require("../../../../auth/auth.service");
const incidentSubGroupService = require("./incidentSubGroup.service");
const {
    validateAddIncidentSubGroupPayload,
    validateUpdateIncidentSubGroupPayload,
} = require("./incidentSubGroup.validator");

const {
    fetchAllData,
    fetchById,
    softDeleteData,
} = require("../../../../shared/helpers/masterCreator")({ table: "MST_FLT_Incident_Sub_Group" });

/**
 * @swagger
 * components:
 *   schemas:
 *     IncidentSubGroup:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         incidentGroupMasterId:
 *           type: string
 *           format: uuid
 *         incidentSubGroupName:
 *           type: string
 *         description:
 *           type: string
 *           nullable: true
 *         isActive:
 *           type: boolean
 *       example:
 *         id: "subgroup-uuid-1"
 *         incidentGroupMasterId: "group-uuid-1"
 *         incidentSubGroupName: "Short Circuit"
 *         description: "Wiring short circuit issues"
 *         isActive: true
 *     IncidentSubGroupCreate:
 *       type: object
 *       required:
 *         - incidentGroupMasterId
 *         - incidentSubGroupName
 *       properties:
 *         incidentGroupMasterId:
 *           type: string
 *           format: uuid
 *         incidentSubGroupName:
 *           type: string
 *         description:
 *           type: string
 *           nullable: true
 *         isActive:
 *           type: boolean
 *           default: true
 *       example:
 *         incidentGroupMasterId: "group-uuid-1"
 *         incidentSubGroupName: "Short Circuit"
 *         description: "Wiring short circuit issues"
 *         isActive: true
 *     IncidentSubGroupUpdate:
 *       allOf:
 *         - $ref: '#/components/schemas/IncidentSubGroupCreate'
 */

/**
 * @swagger
 * tags:
 *   - name: Incident Sub Group
 *     description: Incident sub group / sub type management APIs
 */

/**
 * @swagger
 * paths:
 *   /incidentSubGroup/search-incidentSubGroup:
 *     post:
 *       summary: Get all incident sub groups
 *       tags: [Incident Sub Group]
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
 *           description: List of incident sub groups
 *   /incidentSubGroup/details-incidentSubGroup/{id}:
 *     post:
 *       summary: Get incident sub group by ID
 *       tags: [Incident Sub Group]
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
 *           description: Incident sub group details
 *   /incidentSubGroup/add-incidentSubGroup:
 *     post:
 *       summary: Add a new incident sub group
 *       tags: [Incident Sub Group]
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
 *               $ref: '#/components/schemas/IncidentSubGroupCreate'
 *       responses:
 *         200:
 *           description: Incident sub group added successfully
 *   /incidentSubGroup/update-incidentSubGroup/{id}:
 *     put:
 *       summary: Update incident sub group by ID
 *       tags: [Incident Sub Group]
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
 *               $ref: '#/components/schemas/IncidentSubGroupUpdate'
 *       responses:
 *         200:
 *           description: Incident sub group updated successfully
 *   /incidentSubGroup/delete-incidentSubGroup/{id}:
 *     delete:
 *       summary: Soft delete incident sub group by ID
 *       tags: [Incident Sub Group]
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
 *           description: Incident sub group deleted successfully
 */

router.all("*", authService.validate);

router.post("/search-incidentSubGroup", (req, res, next) => {
    req.body = req.body || {};
    req.body.filters = req.body.filters || {};
    req.body.filters.deleted = false;
    if (req.user.role !== "Super Admin") {
        req.body.clientId = [req.user.clientId, 1000];
        req.body.companyId = [req.headers['company'], ""];
    }
    return requestHandler(fetchAllData)(req, res, next);
});

router.post("/details-incidentSubGroup/:id", (req, res, next) => {
    req.body = req.body || {};
    req.body.filters = req.body.filters || {};
    req.body.filters.deleted = false;
    if (req.user.role !== "Super Admin") {
        req.body.clientId = [req.user.clientId, 1000];
        req.body.companyId = [req.headers['company'], ""];
    }
    return requestHandler(fetchById)(req, res, next);
});

router.post("/add-incidentSubGroup", requestHandler(async (req) => {
    validateAddIncidentSubGroupPayload(req.body);
    req.body.companyId = req.headers["company"];
    req.body.createdBy = req.user?.name || "System";
    req.body.clientId = req.user?.clientId ?? 1000;
    req.body.createdByRole = req.user?.role;
    req.body.createdById = req.user?.id;
    return incidentSubGroupService.addIncidentSubGroup(req.body);
}));

router.put("/update-incidentSubGroup/:id", requestHandler(async (req) => {
    if (req.body.id) {
        delete req.body.id;
    }
    validateUpdateIncidentSubGroupPayload(req.body);
    req.body.clientId = req.user?.clientId ?? 1000;
    req.body.companyId = req.headers["company"];
    req.body.updateBy = req.user?.name || "System";
    req.body.requestedByRole = req.user?.role;
    return incidentSubGroupService.updateIncidentSubGroup(req.params.id, req.body);
}));

router.delete("/delete-incidentSubGroup/:id?", requestHandler(softDeleteData));

module.exports = router;
