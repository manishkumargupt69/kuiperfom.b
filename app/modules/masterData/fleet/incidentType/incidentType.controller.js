const router = require("express").Router();
const { requestHandler } = require("../../../../shared/http/reqHandler");
const authService = require("../../../../auth/auth.service");
const incidentTypeService = require("./incidentType.service");
const {
    validateAddIncidentTypePayload,
    validateUpdateIncidentTypePayload,
} = require("./incidentType.validator");

const {
    fetchAllData,
    fetchById,
    softDeleteData,
} = require("../../../../shared/helpers/masterCreator")({ table: "MST_FLT_Incident_Type" });

/**
 * @swagger
 * components:
 *   schemas:
 *     IncidentType:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         incidentTypeName:
 *           type: string
 *         description:
 *           type: string
 *           nullable: true
 *         isActive:
 *           type: boolean
 *       example:
 *         id: "type-uuid-1"
 *         incidentTypeName: "Electrical Failure"
 *         description: "Issues related to electrical lines and breakers"
 *         isActive: true
 *     IncidentTypeCreate:
 *       type: object
 *       required:
 *         - incidentTypeName
 *       properties:
 *         incidentTypeName:
 *           type: string
 *         description:
 *           type: string
 *           nullable: true
 *         isActive:
 *           type: boolean
 *           default: true
 *       example:
 *         incidentTypeName: "Electrical Failure"
 *         description: "Issues related to electrical lines and breakers"
 *         isActive: true
 *     IncidentTypeUpdate:
 *       allOf:
 *         - $ref: '#/components/schemas/IncidentTypeCreate'
 */

/**
 * @swagger
 * tags:
 *   - name: Incident Type
 *     description: Incident type management APIs
 */

/**
 * @swagger
 * paths:
 *   /incidentType/search-incidentType:
 *     post:
 *       summary: Get all incident types
 *       tags: [Incident Type]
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
 *           description: List of incident types
 *   /incidentType/details-incidentType/{id}:
 *     post:
 *       summary: Get incident type by ID
 *       tags: [Incident Type]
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
 *           description: Incident type details
 *   /incidentType/add-incidentType:
 *     post:
 *       summary: Add a new incident type
 *       tags: [Incident Type]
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
 *               $ref: '#/components/schemas/IncidentTypeCreate'
 *       responses:
 *         200:
 *           description: Incident type added successfully
 *   /incidentType/update-incidentType/{id}:
 *     put:
 *       summary: Update incident type by ID
 *       tags: [Incident Type]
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
 *               $ref: '#/components/schemas/IncidentTypeUpdate'
 *       responses:
 *         200:
 *           description: Incident type updated successfully
 *   /incidentType/delete-incidentType/{id}:
 *     delete:
 *       summary: Soft delete incident type by ID
 *       tags: [Incident Type]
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
 *           description: Incident type deleted successfully
 */

router.all("*", authService.validate);

router.post("/search-incidentType", (req, res, next) => {
    req.body = req.body || {};
    req.body.filters = req.body.filters || {};
    req.body.filters.deleted = false;
    if (req.user.role !== "Super Admin") {
        req.body.clientId = [req.user.clientId, 1000];
        req.body.companyId = [req.headers['company'], ""];
    }
    return requestHandler(fetchAllData)(req, res, next);
});

router.post("/details-incidentType/:id", (req, res, next) => {
    req.body = req.body || {};
    req.body.filters = req.body.filters || {};
    req.body.filters.deleted = false;
    if (req.user.role !== "Super Admin") {
        req.body.clientId = [req.user.clientId, 1000];
        req.body.companyId = [req.headers['company'], ""];
    }
    return requestHandler(fetchById)(req, res, next);
});

router.post("/add-incidentType", requestHandler(async (req) => {
    validateAddIncidentTypePayload(req.body);
    req.body.companyId = req.headers["company"];
    req.body.createdBy = req.user?.name || "System";
    req.body.clientId = req.user?.clientId ?? 1000;
    req.body.createdByRole = req.user?.role;
    req.body.createdById = req.user?.id;
    return incidentTypeService.addIncidentType(req.body);
}));

router.put("/update-incidentType/:id", requestHandler(async (req) => {
    if (req.body.id) {
        delete req.body.id;
    }
    validateUpdateIncidentTypePayload(req.body);
    req.body.clientId = req.user?.clientId ?? 1000;
    req.body.companyId = req.headers["company"];
    req.body.updateBy = req.user?.name || "System";
    req.body.requestedByRole = req.user?.role;
    return incidentTypeService.updateIncidentType(req.params.id, req.body);
}));

router.delete("/delete-incidentType/:id?", requestHandler(softDeleteData));

module.exports = router;
