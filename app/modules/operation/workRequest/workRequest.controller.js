const router = require('express').Router();
const { requestHandler } = require('../../../shared/http/reqHandler');
const workRequestService = require('./workRequest.service');
const authService = require('../../../auth/auth.service');
const { uploadTicketAttachment } = require('../../../shared/files/multerUploader');
const GCSUploader = require('../../../shared/files/GCSUploader');

const {
    fetchAllData,
    fetchById,
} = require('../../../shared/helpers/masterCreator')({ table: 'OPS_Work_Request' });

/**
 * @swagger
 * components:
 *   schemas:
 *     WorkRequest:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         requestNumber:
 *           type: string
 *           example: "WR-20260824-0001"
 *         workGroupId:
 *           type: string
 *         workSubGroupId:
 *           type: string
 *         workItemId:
 *           type: string
 *         targetCompletionDate:
 *           type: string
 *           format: date-time
 *         assignedToUserId:
 *           type: string
 *         status:
 *           type: string
 *           enum: [PENDING, STARTED, HOLD, COMPLETED]
 *         progressPercent:
 *           type: number
 *         remarks:
 *           type: string
 *         mediaUrls:
 *           type: array
 *           items:
 *             type: string
 *         voiceNoteUrl:
 *           type: string
 *       example:
 *         id: "a1b2c3d4-5678-90ab-cdef-1234567890ab"
 *         requestNumber: "WR-20260824-0001"
 *         status: "PENDING"
 *         progressPercent: 0.0
 *         remarks: "Initial work request"
 *
 *     WorkRequestCreate:
 *       type: object
 *       required:
 *         - workGroupId
 *       properties:
 *         workGroupId:
 *           type: string
 *           description: ID of selected Work Group
 *         workSubGroupId:
 *           type: string
 *           description: ID of selected Work Sub Group
 *         workItemId:
 *           type: string
 *           description: ID of selected Work Item
 *         targetCompletionDate:
 *           type: string
 *           format: date-time
 *           description: Target completion date
 *         assignedToUserId:
 *           type: string
 *           description: User ID to assign work request to
 *         remarks:
 *           type: string
 *           description: Remarks or description
 *       example:
 *         workGroupId: "wg-uuid-123"
 *         workSubGroupId: "wsg-uuid-456"
 *         workItemId: "wi-uuid-789"
 *         targetCompletionDate: "2026-08-30T18:00:00Z"
 *         assignedToUserId: "user-uuid-101"
 *         remarks: "Repair HVAC in block B"
 *
 *     WorkRequestUpdate:
 *       type: object
 *       properties:
 *         workGroupId:
 *           type: string
 *         workSubGroupId:
 *           type: string
 *         workItemId:
 *           type: string
 *         targetCompletionDate:
 *           type: string
 *           format: date-time
 *         assignedToUserId:
 *           type: string
 *         remarks:
 *           type: string
 *       example:
 *         targetCompletionDate: "2026-09-05T18:00:00Z"
 *         assignedToUserId: "user-uuid-102"
 *         remarks: "Updated target date and assigned user"
 */

/**
 * @swagger
 * tags:
 *   - name: WorkRequest
 *     description: 3.6 Create/View & 4.2 Work Assigned Management APIs
 */

/**
 * @swagger
 * /workRequest/search-work-request:
 *   post:
 *     summary: Search work requests (Fetch All Data)
 *     tags: [WorkRequest]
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
 *             type: object
 *             properties:
 *               page:
 *                 type: integer
 *                 example: 1
 *               limit:
 *                 type: integer
 *                 example: 50
 *               search:
 *                 type: object
 *                 example:
 *                   requestNumber: "WR"
 *               filters:
 *                 type: object
 *                 example:
 *                   assignedToUserId: "user-uuid-101"
 *                   status: "STARTED"
 *     responses:
 *       200:
 *         description: List of work requests
 *
 * /workRequest/details-work-request/{id}:
 *   post:
 *     summary: Get work request by ID (Fetch By ID)
 *     tags: [WorkRequest]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *       - RoleHeader: []
 *       - BranchHeader: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Work request details
 *
 * /workRequest/add-work-request:
 *   post:
 *     summary: 3.6 Create Work Request
 *     tags: [WorkRequest]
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
 *             $ref: '#/components/schemas/WorkRequestCreate'
 *     responses:
 *       201:
 *         description: Work request created successfully
 *
 * /workRequest/update-work-request/{id}:
 *   put:
 *     summary: Edit Work Request by ID
 *     tags: [WorkRequest]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *       - RoleHeader: []
 *       - BranchHeader: []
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
 *             $ref: '#/components/schemas/WorkRequestUpdate'
 *     responses:
 *       200:
 *         description: Work request updated successfully
 *
 * /workRequest/action-start/{id}:
 *   put:
 *     summary: Action Button - Start Work Request (Status -> STARTED)
 *     tags: [WorkRequest]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *       - RoleHeader: []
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
 *                 example: "Started work on site"
 *               progressPercent:
 *                 type: number
 *                 example: 25.0
 *               files:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 *                 description: Upload photo, video, or voice note file(s)
 *     responses:
 *       200:
 *         description: Work request marked as STARTED
 *
 * /workRequest/action-hold/{id}:
 *   put:
 *     summary: Action Button - Hold Work Request (Status -> HOLD)
 *     tags: [WorkRequest]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *       - RoleHeader: []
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
 *                 example: "Waiting for spare parts"
 *               progressPercent:
 *                 type: number
 *                 example: 50.0
 *               files:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 *     responses:
 *       200:
 *         description: Work request marked as HOLD
 *
 * /workRequest/action-resume/{id}:
 *   put:
 *     summary: Action Button - Resume Work Request (Status -> STARTED)
 *     tags: [WorkRequest]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *       - RoleHeader: []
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
 *                 example: "Resuming work"
 *               progressPercent:
 *                 type: number
 *                 example: 50.0
 *               files:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 *     responses:
 *       200:
 *         description: Work request resumed successfully
 *
 * /workRequest/action-complete/{id}:
 *   put:
 *     summary: Action Button - Complete Work Request (Status -> COMPLETED)
 *     tags: [WorkRequest]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *       - RoleHeader: []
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
 *                 example: "Work completed successfully"
 *               files:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 *     responses:
 *       200:
 *         description: Work request marked as COMPLETED
 *
 * /workRequest/history-work-request/{id}:
 *   get:
 *     summary: View History Timeline for Work Request
 *     tags: [WorkRequest]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *       - RoleHeader: []
 *       - BranchHeader: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Work request history timeline
 */

router.all('*', authService.validate);

const extractUploadedFilesAndUrls = async (req) => {
    let voiceNoteUrl = req.body?.voiceNoteUrl;
    let mediaUrls = Array.isArray(req.body?.mediaUrls) ? req.body.mediaUrls : (req.body?.mediaUrls ? [req.body.mediaUrls] : []);

    const files = req.files || (req.file ? [req.file] : []);
    if (files && files.length > 0) {
        const filePaths = files.map((f) => f.path);
        const uploadedResults = await GCSUploader.uploadMultipleToGCS(filePaths, 'work-request');

        files.forEach((f, idx) => {
            const resultUrl = uploadedResults[idx]?.publicUrl;
            if (!resultUrl) return;

            const isAudio = (f.mimetype || '').includes('audio') || (f.originalname || '').match(/\.(mp3|wav|m4a|aac|ogg|webm)$/i) || f.fieldname === 'voiceNote' || f.fieldname === 'voiceNoteFile';
            if (isAudio) {
                voiceNoteUrl = resultUrl;
            } else {
                mediaUrls.push(resultUrl);
            }
        });
    }

    return { voiceNoteUrl, mediaUrls: [...new Set(mediaUrls)] };
};

router.post('/search-work-request', (req, res, next) => {
    if (req.user.role !== "Super Admin") {
        req.body.clientId = req.user.clientId;
        req.body.companyId = req.headers['company'];
    }
    return requestHandler(fetchAllData)(req, res, next);
});

router.post('/details-work-request/:id', (req, res, next) => {
    if (req.user.role !== "Super Admin") {
        req.body.clientId = req.user.clientId;
        req.body.companyId = req.headers['company'];
    }
    return requestHandler(fetchById)(req, res, next);
});

router.post('/add-work-request', requestHandler(async (req) => {
    const payload = {
        ...req.body,
        createdById: req.user?.id,
        companyId: req.headers['company'] || req.user?.companyId,
        clientId: req.user?.clientId,
    };
    return workRequestService.createWorkRequest(payload);
}));

router.put('/update-work-request/:id', requestHandler(async (req) => {
    const payload = {
        ...req.body,
        actionById: req.user?.id,
    };
    return workRequestService.updateWorkRequest(req.params.id, payload);
}));

router.put('/action-start/:id', uploadTicketAttachment.any(), requestHandler(async (req) => {
    const { voiceNoteUrl, mediaUrls } = await extractUploadedFilesAndUrls(req);
    const payload = {
        ...req.body,
        ...(voiceNoteUrl ? { voiceNoteUrl } : {}),
        ...(mediaUrls.length > 0 ? { mediaUrls } : {}),
        actionById: req.user?.id,
    };
    return workRequestService.startWorkRequest(req.params.id, payload);
}));

router.put('/action-hold/:id', uploadTicketAttachment.any(), requestHandler(async (req) => {
    const { voiceNoteUrl, mediaUrls } = await extractUploadedFilesAndUrls(req);
    const payload = {
        ...req.body,
        ...(voiceNoteUrl ? { voiceNoteUrl } : {}),
        ...(mediaUrls.length > 0 ? { mediaUrls } : {}),
        actionById: req.user?.id,
    };
    return workRequestService.holdWorkRequest(req.params.id, payload);
}));

router.put('/action-resume/:id', uploadTicketAttachment.any(), requestHandler(async (req) => {
    const { voiceNoteUrl, mediaUrls } = await extractUploadedFilesAndUrls(req);
    const payload = {
        ...req.body,
        ...(voiceNoteUrl ? { voiceNoteUrl } : {}),
        ...(mediaUrls.length > 0 ? { mediaUrls } : {}),
        actionById: req.user?.id,
    };
    return workRequestService.resumeWorkRequest(req.params.id, payload);
}));

router.put('/action-complete/:id', uploadTicketAttachment.any(), requestHandler(async (req) => {
    const { voiceNoteUrl, mediaUrls } = await extractUploadedFilesAndUrls(req);
    const payload = {
        ...req.body,
        ...(voiceNoteUrl ? { voiceNoteUrl } : {}),
        ...(mediaUrls.length > 0 ? { mediaUrls } : {}),
        actionById: req.user?.id,
    };
    return workRequestService.completeWorkRequest(req.params.id, payload);
}));

router.get('/history-work-request/:id', requestHandler(async (req) => {
    return workRequestService.getWorkRequestHistory(req.params.id);
}));

/**
 * @swagger
 * /workRequest/dashboard:
 *   get:
 *     summary: 4.2 Dashboard - List of work projects assigned to current user
 *     tags: [WorkRequest]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *       - RoleHeader: []
 *     responses:
 *       200:
 *         description: List of assigned work projects with work group count
 *   post:
 *     summary: 4.2 Dashboard - List of work projects assigned to current user
 *     tags: [WorkRequest]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *       - RoleHeader: []
 *     responses:
 *       200:
 *         description: List of assigned work projects with work group count
 *
 * /workRequest/project-workgroups/{projectId}:
 *   get:
 *     summary: 4.3 Work Group Assigned Display - Header Info & List of Work Groups
 *     tags: [WorkRequest]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *       - RoleHeader: []
 *     parameters:
 *       - name: projectId
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Client Name, Project Name, City, Start Date, and Work Groups with assigned work item counts
 *   post:
 *     summary: 4.3 Work Group Assigned Display - Header Info & List of Work Groups
 *     tags: [WorkRequest]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *       - RoleHeader: []
 *     parameters:
 *       - name: projectId
 *         in: path
 *         required: false
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Client Name, Project Name, City, Start Date, and Work Groups with assigned work item counts
 */

router.post('/create-project-jobsheet', requestHandler(async (req) => {
    const payload = {
        ...req.body,
        createdById: req.user?.id,
        companyId: req.body.companyId || req.headers['company'] || req.user?.companyId,
        clientId: req.user?.clientId,
    };
    return workRequestService.createProjectJobsheet(payload);
}));

const handleDashboard = async (req) => {
    return workRequestService.getDashboardProjects(req.user, { ...req.query, ...req.body });
};

router.get('/dashboard', requestHandler(handleDashboard));
router.post('/dashboard', requestHandler(handleDashboard));

const handleProjectWorkGroups = async (req) => {
    const projectId = req.params.projectId || req.body?.projectId || req.query?.projectId;
    return workRequestService.getProjectWorkGroups(projectId, req.user, { ...req.query, ...req.body });
};

router.get('/project-workgroups/:projectId', requestHandler(handleProjectWorkGroups));
router.get('/project-workgroups', requestHandler(handleProjectWorkGroups));
router.post('/project-workgroups/:projectId?', requestHandler(handleProjectWorkGroups));

module.exports = router;


