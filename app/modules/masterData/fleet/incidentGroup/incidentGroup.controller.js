const router = require("express").Router();
const { requestHandler } = require("../../../../shared/http/reqHandler");
const authService = require("../../../../auth/auth.service");
const incidentGroupService = require("./incidentGroup.service");
const {
    validateAddIncidentGroupPayload,
    validateUpdateIncidentGroupPayload,
} = require("./incidentGroup.validator");

const {
    fetchAllData,
    fetchById,
    softDeleteData,
} = require("../../../../shared/helpers/masterCreator")({ table: "MST_FLT_Incident_Group" });

/**
 * @swagger
 * components:
 *   schemas:
 *     IncidentGroup:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         incidentGroupName:
 *           type: string
 *         description:
 *           type: string
 *           nullable: true
 *         isActive:
 *           type: boolean
 *       example:
 *         id: "group-uuid-1"
 *         incidentGroupName: "Electrical Failure"
 *         description: "Issues related to electrical lines and breakers"
 *         isActive: true
 *     IncidentGroupCreate:
 *       type: object
 *       required:
 *         - incidentGroupName
 *       properties:
 *         incidentGroupName:
 *           type: string
 *         description:
 *           type: string
 *           nullable: true
 *         isActive:
 *           type: boolean
 *           default: true
 *       example:
 *         incidentGroupName: "Electrical Failure"
 *         description: "Issues related to electrical lines and breakers"
 *         isActive: true
 *     IncidentGroupUpdate:
 *       allOf:
 *         - $ref: '#/components/schemas/IncidentGroupCreate'
 */

/**
 * @swagger
 * tags:
 *   - name: Incident Group
 *     description: Incident group / type management APIs
 */

/**
 * @swagger
 * paths:
 *   /incidentGroup/search-incidentGroup:
 *     post:
 *       summary: Get all incident groups
 *       tags: [Incident Group]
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
 *           description: List of incident groups
 *   /incidentGroup/details-incidentGroup/{id}:
 *     post:
 *       summary: Get incident group by ID
 *       tags: [Incident Group]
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
 *           description: Incident group details
 *   /incidentGroup/add-incidentGroup:
 *     post:
 *       summary: Add a new incident group
 *       tags: [Incident Group]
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
 *               $ref: '#/components/schemas/IncidentGroupCreate'
 *       responses:
 *         200:
 *           description: Incident group added successfully
 *   /incidentGroup/update-incidentGroup/{id}:
 *     put:
 *       summary: Update incident group by ID
 *       tags: [Incident Group]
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
 *               $ref: '#/components/schemas/IncidentGroupUpdate'
 *       responses:
 *         200:
 *           description: Incident group updated successfully
 *   /incidentGroup/delete-incidentGroup/{id}:
 *     delete:
 *       summary: Soft delete incident group by ID
 *       tags: [Incident Group]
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
 *           description: Incident group deleted successfully
 */

router.all("*", authService.validate);

router.post("/search-incidentGroup", (req, res, next) => {
    req.body = req.body || {};
    req.body.filters = req.body.filters || {};
    req.body.filters.deleted = false;
    if (req.user.role !== "Super Admin") {
        req.body.clientId = [req.user.clientId, 1000];
        req.body.companyId = [req.headers['company'], ""];
    }
    return requestHandler(fetchAllData)(req, res, next);
});

router.post("/details-incidentGroup/:id", (req, res, next) => {
    req.body = req.body || {};
    req.body.filters = req.body.filters || {};
    req.body.filters.deleted = false;
    if (req.user.role !== "Super Admin") {
        req.body.clientId = [req.user.clientId, 1000];
        req.body.companyId = [req.headers['company'], ""];
    }
    return requestHandler(fetchById)(req, res, next);
});

router.post("/add-incidentGroup", requestHandler(async (req) => {
    validateAddIncidentGroupPayload(req.body);
    req.body.companyId = req.headers["company"];
    req.body.createdBy = req.user?.name || "System";
    req.body.clientId = req.user?.clientId ?? 1000;
    req.body.createdByRole = req.user?.role;
    req.body.createdById = req.user?.id;
    return incidentGroupService.addIncidentGroup(req.body);
}));

router.put("/update-incidentGroup/:id", requestHandler(async (req) => {
    if (req.body.id) {
        delete req.body.id;
    }
    validateUpdateIncidentGroupPayload(req.body);
    req.body.clientId = req.user?.clientId ?? 1000;
    req.body.companyId = req.headers["company"];
    req.body.updateBy = req.user?.name || "System";
    req.body.requestedByRole = req.user?.role;
    return incidentGroupService.updateIncidentGroup(req.params.id, req.body);
}));

router.delete("/delete-incidentGroup/:id?", requestHandler(softDeleteData));

module.exports = router;
