const router = require('express').Router();
const { requestHandler, ok, created } = require('../../../shared/http/reqHandler');
const incidentService = require('./incident.service');
const authService = require('../../../auth/auth.service');
const { uploadTicketAttachment } = require('../../../shared/files/multerUploader');
const GCSUploader = require('../../../shared/files/GCSUploader');

/**
 * @swagger
 * components:
 *   schemas:
 *     IncidentCreate:
 *       type: object
 *       required:
 *         - title
 *       properties:
 *         incidentTypeId:
 *           type: string
 *           description: ID of selected Incident Type
 *         incidentSubTypeId:
 *           type: string
 *           description: ID of selected Incident Sub Type
 *         title:
 *           type: string
 *           description: Title or main display of Incident
 *         description:
 *           type: string
 *           description: Detailed description of Incident
 *         assignedToId:
 *           type: string
 *           description: User ID to assign incident to
 *         remarks:
 *           type: string
 *           description: Optional remarks
 *         mediaUrls:
 *           type: array
 *           items:
 *             type: string
 *           description: Array of photo/video URLs
 *         voiceNoteUrl:
 *           type: string
 *           description: Voice note audio file URL
 *
 *     IncidentUpdate:
 *       type: object
 *       properties:
 *         title:
 *           type: string
 *         description:
 *           type: string
 *         incidentTypeId:
 *           type: string
 *         incidentSubTypeId:
 *           type: string
 *         assignedToId:
 *           type: string
 *         remarks:
 *           type: string
 *         mediaUrls:
 *           type: array
 *           items:
 *             type: string
 *         voiceNoteUrl:
 *           type: string
 *
 *     IncidentStatusUpdate:
 *       type: object
 *       required:
 *         - status
 *       properties:
 *         status:
 *           type: string
 *           enum: [PENDING, STARTED, RESOLVED, HOLD, CANCELLED]
 *           description: New status of incident
 *         remarks:
 *           type: string
 *           description: Remarks or incident update details
 *         mediaUrls:
 *           type: array
 *           items:
 *             type: string
 *           description: Uploaded photo or video URLs
 *         voiceNoteUrl:
 *           type: string
 *           description: Voice note audio URL
 *
 *     Incident:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *         incidentNumber:
 *           type: string
 *           example: INC-20260821-0001
 *         incidentTypeId:
 *           type: string
 *         incidentSubTypeId:
 *           type: string
 *         title:
 *           type: string
 *         description:
 *           type: string
 *         status:
 *           type: string
 *           example: PENDING
 *         reportedById:
 *           type: string
 *         assignedToId:
 *           type: string
 *         remarks:
 *           type: string
 *         mediaUrls:
 *           type: array
 *           items:
 *             type: string
 *         voiceNoteUrl:
 *           type: string
 *         createdAt:
 *           type: string
 *           format: date-time
 *         updatedAt:
 *           type: string
 *           format: date-time
 */

/**
 * @swagger
 * tags:
 *   name: Incident
 *   description: 3.7 & 4.3 Incident Management and Report Incident APIs
 */

router.all('*', authService.validate);

const handleCreateIncident = async (req) => {
    const payload = {
        ...req.body,
        reportedById: req.user?.id,
        companyId: req.headers['company'] || req.user?.companyId,
        clientId: req.user?.clientId,
    };
    const data = await incidentService.createIncident(payload);
    return created(data, 'Incident reported successfully');
};

const handleGetIncidents = async (req) => {
    const query = {
        ...req.query,
        ...(req.body || {}),
    };
    const data = await incidentService.getIncidents(query);
    return ok(data, 'Incidents retrieved successfully');
};

const handleGetIncidentById = async (req) => {
    const data = await incidentService.getIncidentById(req.params.id);
    return ok(data, 'Incident details retrieved successfully');
};

const handleUpdateIncident = async (req) => {
    const payload = {
        ...req.body,
        actionById: req.user?.id,
    };
    const data = await incidentService.updateIncident(req.params.id, payload);
    return ok(data, 'Incident updated successfully');
};

const handleUpdateStatus = async (req) => {
    const payload = {
        ...req.body,
        actionById: req.user?.id,
    };
    const data = await incidentService.updateIncidentStatus(req.params.id, payload);
    return ok(data, 'Incident status updated successfully');
};

const handleAddPhotoVideo = async (req) => {
    let mediaUrls = Array.isArray(req.body?.mediaUrls) ? req.body.mediaUrls : (req.body?.mediaUrls ? [req.body.mediaUrls] : []);
    const files = req.files || (req.file ? [req.file] : []);
    if (files.length > 0) {
        const uploaded = await GCSUploader.uploadMultipleToGCS(files.map((f) => f.path), 'incident');
        const uploadedUrls = uploaded.map((u) => u.publicUrl);
        mediaUrls = [...mediaUrls, ...uploadedUrls];
    }
    const payload = {
        ...req.body,
        mediaUrls,
        actionById: req.user?.id,
    };
    const data = await incidentService.addPhotoVideo(req.params.id, payload);
    return ok(data, 'Photo/Video attached to incident successfully');
};

const handleGetHistory = async (req) => {
    const data = await incidentService.getIncidentHistory(req.params.id);
    return ok(data, 'Incident history retrieved successfully');
};

/**
 * @swagger
 * /incident:
 *   post:
 *     summary: 3.7 & 4.3 Create / Report Incident
 *     tags: [Incident]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *       - RoleHeader: []
 *       - BranchHeader: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/IncidentCreate'
 *     responses:
 *       201:
 *         description: Incident reported successfully
 *
 *   get:
 *     summary: 4.3 View and Report Incident List (Search & Sort)
 *     tags: [Incident]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *       - RoleHeader: []
 *       - BranchHeader: []
 *     parameters:
 *       - name: reportedById
 *         in: query
 *         schema:
 *           type: string
 *         description: Filter incidents reported by user
 *       - name: assignedToId
 *         in: query
 *         schema:
 *           type: string
 *         description: Filter incidents assigned to user
 *       - name: status
 *         in: query
 *         schema:
 *           type: string
 *           enum: [PENDING, STARTED, RESOLVED, HOLD, CANCELLED]
 *       - name: incidentTypeId
 *         in: query
 *         schema:
 *           type: string
 *       - name: incidentSubTypeId
 *         in: query
 *         schema:
 *           type: string
 *       - name: search
 *         in: query
 *         schema:
 *           type: string
 *       - name: page
 *         in: query
 *         schema:
 *           type: integer
 *           default: 1
 *       - name: limit
 *         in: query
 *         schema:
 *           type: integer
 *           default: 50
 *     responses:
 *       200:
 *         description: Incidents retrieved successfully
 */
router.post('/', requestHandler(handleCreateIncident));
router.post('/add-incident', requestHandler(handleCreateIncident));

router.get('/', requestHandler(handleGetIncidents));
router.post('/search-incident', requestHandler(handleGetIncidents));

/**
 * @swagger
 * /incident/{id}:
 *   get:
 *     summary: View Incident Details
 *     tags: [Incident]
 *     security:
 *       - TokenAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Incident details
 *
 *   put:
 *     summary: Edit Incident
 *     tags: [Incident]
 *     security:
 *       - TokenAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/IncidentUpdate'
 *     responses:
 *       200:
 *         description: Incident updated successfully
 */
router.get('/:id', requestHandler(handleGetIncidentById));
router.get('/details-incident/:id', requestHandler(handleGetIncidentById));

router.put('/:id', requestHandler(handleUpdateIncident));
router.put('/update-incident/:id', requestHandler(handleUpdateIncident));

/**
 * @swagger
 * /incident/{id}/status:
 *   patch:
 *     summary: 4.3 Update Incident Status / Action Buttons (Started, Resolved, Hold, Photo/Video, Voice Note)
 *     tags: [Incident]
 *     security:
 *       - TokenAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/IncidentStatusUpdate'
 *     responses:
 *       200:
 *         description: Incident status updated successfully
 */
router.patch('/:id/status', requestHandler(handleUpdateStatus));
router.patch('/update-status/:id', requestHandler(handleUpdateStatus));

/**
 * @swagger
 * /incident/{id}/history:
 *   get:
 *     summary: View History Timeline for Incident
 *     tags: [Incident]
 *     security:
 *       - TokenAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Incident history timeline
 */
router.get('/:id/history', requestHandler(handleGetHistory));
router.get('/history-incident/:id', requestHandler(handleGetHistory));

/**
 * @swagger
 * /incident/action/photo-video/{id}:
 *   put:
 *     summary: Action Button - Upload Photo / Video File to Incident
 *     tags: [Incident]
 *     security:
 *       - TokenAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               remarks:
 *                 type: string
 *                 description: Photo/Video remarks
 *               files:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 *                 description: Select photo or video files from disk
 *     responses:
 *       200:
 *         description: Photo/Video attached to incident successfully
 */
router.put('/action/photo-video/:id', uploadTicketAttachment.any(), requestHandler(handleAddPhotoVideo));
router.put('/action-photo-video/:id', uploadTicketAttachment.any(), requestHandler(handleAddPhotoVideo));

module.exports = router;
