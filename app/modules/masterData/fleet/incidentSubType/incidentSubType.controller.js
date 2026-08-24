const router = require("express").Router();
const { requestHandler } = require("../../../../shared/http/reqHandler");
const authService = require("../../../../auth/auth.service");
const incidentSubTypeService = require("./incidentSubType.service");
const {
    validateAddIncidentSubTypePayload,
    validateUpdateIncidentSubTypePayload,
} = require("./incidentSubType.validator");

const {
    fetchAllData,
    fetchById,
    softDeleteData,
} = require("../../../../shared/helpers/masterCreator")({ table: "MST_FLT_Incident_Sub_Type" });

/**
 * @swagger
 * components:
 *   schemas:
 *     IncidentSubType:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         incidentTypeMasterId:
 *           type: string
 *           format: uuid
 *         incidentSubTypeName:
 *           type: string
 *         description:
 *           type: string
 *           nullable: true
 *         isActive:
 *           type: boolean
 *       example:
 *         id: "subtype-uuid-1"
 *         incidentTypeMasterId: "type-uuid-1"
 *         incidentSubTypeName: "Short Circuit"
 *         description: "Wiring short circuit issues"
 *         isActive: true
 *     IncidentSubTypeCreate:
 *       type: object
 *       required:
 *         - incidentTypeMasterId
 *         - incidentSubTypeName
 *       properties:
 *         incidentTypeMasterId:
 *           type: string
 *           format: uuid
 *         incidentSubTypeName:
 *           type: string
 *         description:
 *           type: string
 *           nullable: true
 *         isActive:
 *           type: boolean
 *           default: true
 *       example:
 *         incidentTypeMasterId: "type-uuid-1"
 *         incidentSubTypeName: "Short Circuit"
 *         description: "Wiring short circuit issues"
 *         isActive: true
 *     IncidentSubTypeUpdate:
 *       allOf:
 *         - $ref: '#/components/schemas/IncidentSubTypeCreate'
 */

/**
 * @swagger
 * tags:
 *   - name: Incident Sub Type
 *     description: Incident sub type management APIs
 */

/**
 * @swagger
 * paths:
 *   /incidentSubType/search-incidentSubType:
 *     post:
 *       summary: Get all incident sub types
 *       tags: [Incident Sub Type]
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
 *           description: List of incident sub types
 *   /incidentSubType/details-incidentSubType/{id}:
 *     post:
 *       summary: Get incident sub type by ID
 *       tags: [Incident Sub Type]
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
 *           description: Incident sub type details
 *   /incidentSubType/add-incidentSubType:
 *     post:
 *       summary: Add a new incident sub type
 *       tags: [Incident Sub Type]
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
 *               $ref: '#/components/schemas/IncidentSubTypeCreate'
 *       responses:
 *         200:
 *           description: Incident sub type added successfully
 *   /incidentSubType/update-incidentSubType/{id}:
 *     put:
 *       summary: Update incident sub type by ID
 *       tags: [Incident Sub Type]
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
 *               $ref: '#/components/schemas/IncidentSubTypeUpdate'
 *       responses:
 *         200:
 *           description: Incident sub type updated successfully
 *   /incidentSubType/delete-incidentSubType/{id}:
 *     delete:
 *       summary: Soft delete incident sub type by ID
 *       tags: [Incident Sub Type]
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
 *           description: Incident sub type deleted successfully
 */

router.all("*", authService.validate);

router.post("/search-incidentSubType", (req, res, next) => {
    req.body = req.body || {};
    req.body.filters = req.body.filters || {};
    req.body.filters.deleted = false;
    if (req.user.role !== "Super Admin") {
        req.body.clientId = [req.user.clientId, 1000];
        req.body.companyId = [req.headers['company'], ""];
    }
    return requestHandler(fetchAllData)(req, res, next);
});

router.post("/details-incidentSubType/:id", (req, res, next) => {
    req.body = req.body || {};
    req.body.filters = req.body.filters || {};
    req.body.filters.deleted = false;
    if (req.user.role !== "Super Admin") {
        req.body.clientId = [req.user.clientId, 1000];
        req.body.companyId = [req.headers['company'], ""];
    }
    return requestHandler(fetchById)(req, res, next);
});

router.post("/add-incidentSubType", requestHandler(async (req) => {
    validateAddIncidentSubTypePayload(req.body);
    req.body.companyId = req.headers["company"];
    req.body.createdBy = req.user?.name || "System";
    req.body.clientId = req.user?.clientId ?? 1000;
    req.body.createdByRole = req.user?.role;
    req.body.createdById = req.user?.id;
    return incidentSubTypeService.addIncidentSubType(req.body);
}));

router.put("/update-incidentSubType/:id", requestHandler(async (req) => {
    if (req.body.id) {
        delete req.body.id;
    }
    validateUpdateIncidentSubTypePayload(req.body);
    req.body.clientId = req.user?.clientId ?? 1000;
    req.body.companyId = req.headers["company"];
    req.body.updateBy = req.user?.name || "System";
    req.body.requestedByRole = req.user?.role;
    return incidentSubTypeService.updateIncidentSubType(req.params.id, req.body);
}));

router.delete("/delete-incidentSubType/:id?", requestHandler(softDeleteData));

module.exports = router;
