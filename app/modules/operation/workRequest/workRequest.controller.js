const router = require('express').Router();
const { requestHandler } = require('../../../shared/http/reqHandler');
const workRequestService = require('./workRequest.service');
const authService = require('../../../auth/auth.service');
const { uploadTicketAttachment } = require('../../../shared/files/multerUploader');
const GCSUploader = require('../../../shared/files/GCSUploader');

const {
    fetchAllData,
    fetchById,
} = require('../../../shared/helpers/masterCreator')({ table: 'OPS_WorkItem_Against_Project' });

/**
 * @swagger
 * components:
 *   schemas:
 *     WorkRequestCreatePayload:
 *       type: object
 *       required:
 *         - projectId
 *         - workGroupId
 *         - workSubGroupId
 *         - workItemId
 *       properties:
 *         projectId:
 *           type: string
 *           description: ID of selected Project
 *           example: "7e7be9fb-abbf-44b6-b1e5-974b03582887"
 *         workGroupId:
 *           type: string
 *           description: ID of selected Work Group
 *           example: "114d7d66-8ae5-4c50-bd1c-2f15cbda8b49"
 *         workSubGroupId:
 *           type: string
 *           description: ID of selected Work Sub Group
 *           example: "44377ac6-9a61-46f2-8403-ead8a9afbc4b"
 *         workItemId:
 *           type: string
 *           description: ID of selected Work Item
 *           example: "c794be45-ce69-40c3-a0a8-1eb54173699a"
 *         targetCompletionDate:
 *           type: string
 *           format: date-time
 *         assignedUserIds:
 *           type: array
 *           items:
 *             type: string
 *           example: ["b48ad564-496c-4bfb-b297-9cfe6618b6c5"]
 *         remarks:
 *           type: string
 *           example: "Repair equipment on site"
 *
 *     WorkRequestUpdatePayload:
 *       type: object
 *       properties:
 *         projectId:
 *           type: string
 *         workGroupId:
 *           type: string
 *         workSubGroupId:
 *           type: string
 *         workItemId:
 *           type: string
 *         targetCompletionDate:
 *           type: string
 *           format: date-time
 *         assignedUserIds:
 *           type: array
 *           items:
 *             type: string
 *         status:
 *           type: string
 *           enum: [PENDING, STARTED, HOLD, COMPLETED]
 *         progressPercent:
 *           type: number
 *         remarks:
 *           type: string
 *
 *     WorkRequestAssignPayload:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           description: Row ID of OPS_WorkItem_Against_Project (Optional if passed in URL path or Header)
 *           example: "7e7be9fb-abbf-44b6-b1e5-974b03582887"
 *         assignedUserIds:
 *           type: array
 *           items:
 *             type: string
 *           description: Array of User IDs to assign
 *           example: ["b48ad564-496c-4bfb-b297-9cfe6618b6c5"]
 *         assignedToUserId:
 *           type: string
 *           description: Single User ID to assign (Alternative to assignedUserIds)
 *           example: "b48ad564-496c-4bfb-b297-9cfe6618b6c5"
 *         remarks:
 *           type: string
 *           example: "Assigned technician for repairs"
 */

/**
 * @swagger
 * tags:
 *   - name: WorkRequest
 *     description: 3.6 Create / View and Assign Work Request APIs (OPS_WorkItem_Against_Project)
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

/**
 * @swagger
 * /work-request/create:
 *   post:
 *     summary: 3.6 Create Work Request (with Project Selection, Work Group, Sub Group, Work Item & User Assignment)
 *     tags: [WorkRequest]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/WorkRequestCreatePayload'
 *     responses:
 *       201:
 *         description: Work request created successfully
 */
const handleCreateWorkRequest = async (req) => {
    const payload = {
        ...req.body,
        createdById: req.user?.id,
        clientId: req.user?.clientId,
    };
    return workRequestService.createWorkRequest(payload);
};

router.post(['/create', '/add-work-request', '/create-work-request'], requestHandler(handleCreateWorkRequest));

/**
 * @swagger
 * /work-request/update/{id}:
 *   put:
 *     summary: Edit / Update Work Request by ID
 *     tags: [WorkRequest]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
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
 *             $ref: '#/components/schemas/WorkRequestUpdatePayload'
 *     responses:
 *       200:
 *         description: Work request updated successfully
 */
const handleUpdateWorkRequest = async (req) => {
    const payload = {
        ...req.body,
        actionById: req.user?.id,
    };
    return workRequestService.updateWorkRequest(req.params.id, payload);
};

router.put(['/update/:id', '/update-work-request/:id', '/edit-work-request/:id'], requestHandler(handleUpdateWorkRequest));

/**
 * @swagger
 * /work-request/assign/{id}:
 *   put:
 *     summary: 3.6 Assign Users to Work Request Row (Accepts Row ID in URL path parameter, Header 'id', or Body 'id')
 *     tags: [WorkRequest]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: false
 *         schema:
 *           type: string
 *         description: Row ID of OPS_WorkItem_Against_Project (Optional if passed in Header 'id' or Body)
 *       - name: id
 *         in: header
 *         required: false
 *         schema:
 *           type: string
 *         description: Row ID of OPS_WorkItem_Against_Project passed via HTTP Header
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/WorkRequestAssignPayload'
 *     responses:
 *       200:
 *         description: Users assigned successfully to work request
 */
const handleAssignWorkRequest = async (req) => {
    const targetId = req.params.id
        || req.headers?.id
        || req.headers?.['row-id']
        || req.headers?.['row_id']
        || req.headers?.['work-request-id']
        || req.headers?.['work-item-id']
        || req.body?.id
        || req.body?.workItemAgainstProjectId;

    const payload = {
        ...req.body,
        actionById: req.user?.id,
    };
    return workRequestService.assignWorkRequest(targetId, payload);
};

router.put(['/assign/:id?', '/assign-work-request/:id?', '/assign-user/:id?', '/assign'], requestHandler(handleAssignWorkRequest));
router.post(['/assign/:id?', '/assign-work-request/:id?', '/assign-user/:id?', '/assign'], requestHandler(handleAssignWorkRequest));

/**
 * @swagger
 * /work-request/delete/{id}:
 *   delete:
 *     summary: Delete Work Request by ID
 *     tags: [WorkRequest]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Work request deleted successfully
 */
router.delete(['/delete/:id', '/delete-work-request/:id'], requestHandler(async (req) => {
    return workRequestService.deleteWorkRequest(req.params.id);
}));

/**
 * @swagger
 * /work-request/search:
 *   post:
 *     summary: Search / List Work Requests
 *     tags: [WorkRequest]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *     responses:
 *       200:
 *         description: List of work requests with pagination
 */
const handleSearchWorkRequest = (req, res, next) => {
    req.body = req.body || {};
    if (req.user.role !== 'Super Admin') {
        req.body.clientId = [req.user.clientId, 1000];
    }
    return requestHandler(fetchAllData)(req, res, next);
};

router.post(['/search', '/search-work-request', '/list'], handleSearchWorkRequest);

/**
 * @swagger
 * /work-request/details/{id}:
 *   post:
 *     summary: Get Work Request Details by ID
 *     tags: [WorkRequest]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Work request details with history and assigned users
 */
const handleDetailsWorkRequest = async (req) => {
    const targetId = req.params.id || req.body?.id;
    return workRequestService.getWorkRequestById(targetId);
};

router.post(['/details/:id', '/details-work-request/:id', '/details'], requestHandler(handleDetailsWorkRequest));
router.get(['/details/:id', '/details-work-request/:id'], requestHandler(handleDetailsWorkRequest));

/**
 * @swagger
 * /work-request/history/{id}:
 *   get:
 *     summary: View History Timeline for Work Request
 *     tags: [WorkRequest]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Timeline of work request history
 */
const handleHistoryWorkRequest = async (req) => {
    return workRequestService.getWorkRequestHistory(req.params.id);
};

router.get(['/history/:id', '/history-work-request/:id', '/view-history/:id'], requestHandler(handleHistoryWorkRequest));
router.post(['/history/:id', '/history-work-request/:id', '/view-history/:id'], requestHandler(handleHistoryWorkRequest));

/**
 * @swagger
 * /work-request/action-start/{id}:
 *   put:
 *     summary: Start Work Request by ID (Supports audio voice notes & image attachments)
 *     tags: [WorkRequest]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Work request status set to STARTED
 */
router.put(['/action-start/:id', '/start/:id'], uploadTicketAttachment.any(), requestHandler(async (req) => {
    const { voiceNoteUrl, mediaUrls } = await extractUploadedFilesAndUrls(req);
    const payload = {
        ...req.body,
        ...(voiceNoteUrl ? { voiceNoteUrl } : {}),
        ...(mediaUrls.length > 0 ? { mediaUrls } : {}),
        actionById: req.user?.id,
    };
    return workRequestService.startWorkRequest(req.params.id, payload);
}));

/**
 * @swagger
 * /work-request/action-hold/{id}:
 *   put:
 *     summary: Hold Work Request by ID
 *     tags: [WorkRequest]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Work request status set to HOLD
 */
router.put(['/action-hold/:id', '/hold/:id'], uploadTicketAttachment.any(), requestHandler(async (req) => {
    const { voiceNoteUrl, mediaUrls } = await extractUploadedFilesAndUrls(req);
    const payload = {
        ...req.body,
        ...(voiceNoteUrl ? { voiceNoteUrl } : {}),
        ...(mediaUrls.length > 0 ? { mediaUrls } : {}),
        actionById: req.user?.id,
    };
    return workRequestService.holdWorkRequest(req.params.id, payload);
}));

/**
 * @swagger
 * /work-request/action-resume/{id}:
 *   put:
 *     summary: Resume Work Request by ID
 *     tags: [WorkRequest]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Work request resumed to STARTED
 */
router.put(['/action-resume/:id', '/resume/:id'], uploadTicketAttachment.any(), requestHandler(async (req) => {
    const { voiceNoteUrl, mediaUrls } = await extractUploadedFilesAndUrls(req);
    const payload = {
        ...req.body,
        ...(voiceNoteUrl ? { voiceNoteUrl } : {}),
        ...(mediaUrls.length > 0 ? { mediaUrls } : {}),
        actionById: req.user?.id,
    };
    return workRequestService.resumeWorkRequest(req.params.id, payload);
}));

/**
 * @swagger
 * /work-request/action-complete/{id}:
 *   put:
 *     summary: Complete Work Request by ID
 *     tags: [WorkRequest]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Work request status set to COMPLETED (100% progress)
 */
router.put(['/action-complete/:id', '/complete/:id'], uploadTicketAttachment.any(), requestHandler(async (req) => {
    const { voiceNoteUrl, mediaUrls } = await extractUploadedFilesAndUrls(req);
    const payload = {
        ...req.body,
        ...(voiceNoteUrl ? { voiceNoteUrl } : {}),
        ...(mediaUrls.length > 0 ? { mediaUrls } : {}),
        actionById: req.user?.id,
    };
    return workRequestService.completeWorkRequest(req.params.id, payload);
}));

/**
 * @swagger
 * /work-request/create-project-jobsheet:
 *   post:
 *     summary: Create Project Jobsheet with batch work items
 *     tags: [WorkRequest]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *     responses:
 *       200:
 *         description: Project jobsheet created successfully
 */
router.post('/create-project-jobsheet', requestHandler(async (req) => {
    const payload = {
        ...req.body,
        createdById: req.user?.id,
        clientId: req.user?.clientId,
    };
    return workRequestService.createProjectJobsheet(payload);
}));

/**
 * @swagger
 * /work-request/dashboard-projects:
 *   post:
 *     summary: 4.2 Dashboard Projects (POST API) - List assigned work projects with work group counts (Admin sees all, User sees self)
 *     tags: [WorkRequest]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               clientId:
 *                 type: integer
 *     responses:
 *       200:
 *         description: Dashboard work projects retrieved successfully
 *
 * /work-request/dashboard:
 *   post:
 *     summary: 4.2 Dashboard Projects Alias (POST API)
 *     tags: [WorkRequest]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *     responses:
 *       200:
 *         description: Dashboard work projects retrieved successfully
 */
const handleDashboard = async (req) => {
    return workRequestService.getDashboardProjects(req.user, { ...req.query, ...req.body });
};

router.post(['/dashboard-projects', '/dashboard', '/user-dashboard'], requestHandler(handleDashboard));
router.get(['/dashboard-projects', '/dashboard', '/user-dashboard'], requestHandler(handleDashboard));

/**
 * @swagger
 * /work-request/project-workgroups/{projectId}:
 *   put:
 *     summary: 4.3 Work Group Assigned Display (PUT API) - Client Name, Project Name, City, Start Date & Work Groups by Project ID
 *     tags: [WorkRequest]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *     parameters:
 *       - name: projectId
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *         description: Project ID of the selected project
 *       - name: projectId
 *         in: header
 *         required: false
 *         schema:
 *           type: string
 *         description: Project ID passed via HTTP Header (Fallback)
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               projectId:
 *                 type: string
 *                 example: "7e7be9fb-abbf-44b6-b1e5-974b03582887"
 *     responses:
 *       200:
 *         description: Project work groups retrieved successfully
 *
 * /work-request/project-workgroups:
 *   put:
 *     summary: 4.3 Work Group Assigned Display Alias (PUT API)
 *     tags: [WorkRequest]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *     responses:
 *       200:
 *         description: Project work groups retrieved successfully
 */
const handleProjectWorkGroups = async (req) => {
    const projectId = req.params.projectId
        || req.headers?.projectid
        || req.headers?.['project-id']
        || req.headers?.['project_id']
        || req.body?.projectId
        || req.query?.projectId;

    return workRequestService.getProjectWorkGroups(projectId, req.user, { ...req.query, ...req.body });
};

router.put(['/project-workgroups/:projectId?', '/project-workgroups', '/workgroups-assigned/:projectId?', '/workgroups-assigned'], requestHandler(handleProjectWorkGroups));
router.post(['/project-workgroups/:projectId?', '/project-workgroups', '/workgroups-assigned/:projectId?', '/workgroups-assigned'], requestHandler(handleProjectWorkGroups));
router.get(['/project-workgroups/:projectId?', '/project-workgroups', '/workgroups-assigned/:projectId?', '/workgroups-assigned'], requestHandler(handleProjectWorkGroups));

module.exports = router;


