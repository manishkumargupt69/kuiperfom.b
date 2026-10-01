const router = require('express').Router();
const { requestHandler } = require('../../../shared/http/reqHandler');
const workRequestService = require('./workRequest.service');
const authService = require('../../../auth/auth.service');
const { uploadTicketAttachment } = require('../../../shared/files/multerUploader');
const GCSUploader = require('../../../shared/files/GCSUploader');

const {
    fetchAllData,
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
 *         assignedUsers:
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
 *         assignedUsers:
 *           type: array
 *           items:
 *             type: string
 *         status:
 *           type: string
 *           enum: [PENDING, ASSIGNED, STARTED, HOLD, RESUME, COMPLETED]
 *         progressPercent:
 *           type: number
 *         remarks:
 *           type: string
 *
 *     WorkRequestAssignPayload:
 *       type: object
 *       required:
 *         - assignedUsers
 *       properties:
 *         assignedUsers:
 *           type: array
 *           items:
 *             type: string
 *           description: Array of User IDs to assign
 *           example: ["b48ad564-496c-4bfb-b297-9cfe6618b6c5"]
 *         remarks:
 *           type: string
 *           example: "Assigned technician for repairs"
 */

/**
 * @swagger
 * tags:
 *   - name: WorkRequest
 *     description: Create / View and Assign Work Request APIs (OPS_WorkItem_Against_Project)
 */

/**
 * @swagger
 * /work-request/create:
 *   post:
 *     summary: Create Work Request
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
 *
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
 *
 * /work-request/assign/{id}:
 *   put:
 *     summary: Assign Users to Work Request Row by ID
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
 *         description: Row ID of OPS_WorkItem_Against_Project
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/WorkRequestAssignPayload'
 *     responses:
 *       200:
 *         description: Users assigned successfully to work request
 *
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
 *
 * /work-request/search:
 *   post:
 *     summary: Search / List Work Requests with status counts
 *     tags: [WorkRequest]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *     responses:
 *       200:
 *         description: List of work requests with status counts & pagination
 *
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
 *
 * /work-request/history/{id}:
 *   post:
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
 *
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
 *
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
 *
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
 *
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
 *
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
 *
 * /work-request/dashboard-projects:
 *   post:
 *     summary: Dashboard Projects - List assigned work projects (Supports optional cityId filter)
 *     tags: [WorkRequest]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               cityId:
 *                 type: string
 *                 description: Optional City ID, City Code, or City Name filter
 *                 example: "44377ac6-9a61-46f2-8403-ead8a9afbc4b"
 *     responses:
 *       200:
 *         description: Dashboard work projects with city details retrieved successfully
 *
 * /work-request/dashboard-cities:
 *   post:
 *     summary: 4.4 City List - Show list of Unique Cities from Project Master (City Code & City Name)
 *     tags: [WorkRequest]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *     responses:
 *       200:
 *         description: Unique list of project cities retrieved successfully
 *
 * /work-request/project-workgroups/{projectId}:
 *   post:
 *     summary: Work Group Assigned Display by Project ID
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
 *     responses:
 *       200:
 *         description: Project work groups retrieved successfully
 *
 * /work-request/audit/{id}:
 *   put:
 *     summary: Audit Work Request History entry by ID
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
 *         description: History ID or Work Request ID
 *     requestBody:
 *       required: false
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               files:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 *               filesMeta:
 *                 type: string
 *               data:
 *                 type: string
 *     responses:
 *       200:
 *         description: Work request history audited successfully
 */

router.all('*', authService.validate);

const parseRequestBodyData = (req) => {
    let bodyData = req.body || {};
    if (typeof req.body?.data === 'string') {
        try {
            bodyData = JSON.parse(req.body.data);
        } catch (e) {
            bodyData = req.body;
        }
    } else if (req.body?.data && typeof req.body.data === 'object') {
        bodyData = req.body.data;
    }

    let filesMeta = req.body?.filesMeta;
    if (typeof filesMeta === 'string') {
        try {
            filesMeta = JSON.parse(filesMeta);
        } catch (e) {
            // keep as is
        }
    }

    return {
        ...bodyData,
        ...(filesMeta ? { filesMeta } : {}),
    };
};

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

const handleCreateWorkRequest = async (req) => {
    const parsed = parseRequestBodyData(req);
    const { voiceNoteUrl, mediaUrls } = await extractUploadedFilesAndUrls(req);

    const payload = {
        ...parsed,
        ...(voiceNoteUrl ? { voiceNoteUrl } : {}),
        ...(mediaUrls.length > 0 ? { mediaUrls } : {}),
        createdById: req.user?.id,
        clientId: req.user?.clientId,
    };
    return workRequestService.createWorkRequest(payload);
};

const handleUpdateWorkRequest = async (req) => {
    const parsed = parseRequestBodyData(req);
    const { voiceNoteUrl, mediaUrls } = await extractUploadedFilesAndUrls(req);

    const payload = {
        ...parsed,
        ...(voiceNoteUrl ? { voiceNoteUrl } : {}),
        ...(mediaUrls.length > 0 ? { mediaUrls } : {}),
        actionById: req.user?.id,
    };
    return workRequestService.updateWorkRequest(req.params.id, payload);
};

const handleAssignWorkRequest = async (req) => {
    const parsed = parseRequestBodyData(req);
    const { voiceNoteUrl, mediaUrls } = await extractUploadedFilesAndUrls(req);

    const payload = {
        ...parsed,
        ...(voiceNoteUrl ? { voiceNoteUrl } : {}),
        ...(mediaUrls.length > 0 ? { mediaUrls } : {}),
        actionById: req.user?.id,
    };
    return workRequestService.assignWorkRequest(req.params.id, payload);
};

const handleSearchWorkRequest = async (req) => {
    const parsed = parseRequestBodyData(req);
    return workRequestService.searchWorkRequests(req.user, { ...req.query, ...parsed });
};

const handleDetailsWorkRequest = async (req) => {
    const parsed = parseRequestBodyData(req);
    const id = req.params.id || parsed.id || req.body?.id || req.query?.id;
    return workRequestService.getWorkRequestById(id);
};

const handleHistoryWorkRequest = async (req) => {
    const parsed = parseRequestBodyData(req);
    const id = req.params.id || parsed.id || req.body?.id || req.query?.id;
    return workRequestService.getWorkRequestHistory(id);
};

const handleDashboard = async (req) => {
    const parsed = parseRequestBodyData(req);
    return workRequestService.getDashboardProjects(req.user, { ...req.query, ...parsed });
};

const handleProjectWorkGroups = async (req) => {
    const parsed = parseRequestBodyData(req);
    const projectId = req.params.projectId || parsed.projectId || req.body?.projectId || req.query?.projectId;
    return workRequestService.getProjectWorkGroups(projectId, req.user, { ...req.query, ...parsed });
};

// Router Registrations
router.post('/create', uploadTicketAttachment.any(), requestHandler(handleCreateWorkRequest));
router.put('/update/:id', uploadTicketAttachment.any(), requestHandler(handleUpdateWorkRequest));
router.put('/assign/:id', uploadTicketAttachment.any(), requestHandler(handleAssignWorkRequest));
router.delete('/delete/:id', requestHandler(async (req) => {
    return workRequestService.deleteWorkRequest(req.params.id);
}));

router.post('/search', requestHandler(handleSearchWorkRequest));
router.post('/details/:id', requestHandler(handleDetailsWorkRequest));
router.post('/history/:id', requestHandler(handleHistoryWorkRequest));

router.put('/action-start/:id', uploadTicketAttachment.any(), requestHandler(async (req) => {
    const parsed = parseRequestBodyData(req);
    const { voiceNoteUrl, mediaUrls } = await extractUploadedFilesAndUrls(req);
    const payload = {
        ...parsed,
        ...(voiceNoteUrl ? { voiceNoteUrl } : {}),
        ...(mediaUrls.length > 0 ? { mediaUrls } : {}),
        actionById: req.user?.id,
    };
    return workRequestService.startWorkRequest(req.params.id, payload);
}));

router.put('/action-hold/:id', uploadTicketAttachment.any(), requestHandler(async (req) => {
    const parsed = parseRequestBodyData(req);
    const { voiceNoteUrl, mediaUrls } = await extractUploadedFilesAndUrls(req);
    const payload = {
        ...parsed,
        ...(voiceNoteUrl ? { voiceNoteUrl } : {}),
        ...(mediaUrls.length > 0 ? { mediaUrls } : {}),
        actionById: req.user?.id,
    };
    return workRequestService.holdWorkRequest(req.params.id, payload);
}));

router.put('/action-resume/:id', uploadTicketAttachment.any(), requestHandler(async (req) => {
    const parsed = parseRequestBodyData(req);
    const { voiceNoteUrl, mediaUrls } = await extractUploadedFilesAndUrls(req);
    const payload = {
        ...parsed,
        ...(voiceNoteUrl ? { voiceNoteUrl } : {}),
        ...(mediaUrls.length > 0 ? { mediaUrls } : {}),
        actionById: req.user?.id,
    };
    return workRequestService.resumeWorkRequest(req.params.id, payload);
}));

router.put('/action-complete/:id', uploadTicketAttachment.any(), requestHandler(async (req) => {
    const parsed = parseRequestBodyData(req);
    const { voiceNoteUrl, mediaUrls } = await extractUploadedFilesAndUrls(req);
    const payload = {
        ...parsed,
        ...(voiceNoteUrl ? { voiceNoteUrl } : {}),
        ...(mediaUrls.length > 0 ? { mediaUrls } : {}),
        actionById: req.user?.id,
    };
    return workRequestService.completeWorkRequest(req.params.id, payload);
}));

router.post('/create-project-jobsheet', uploadTicketAttachment.any(), requestHandler(async (req) => {
    const parsed = parseRequestBodyData(req);
    const payload = {
        ...parsed,
        createdById: req.user?.id,
        clientId: req.user?.clientId,
    };
    return workRequestService.createProjectJobsheet(payload);
}));

const handleDashboardCities = async (req) => {
    const parsed = parseRequestBodyData(req);
    return workRequestService.getProjectCities(req.user, { ...req.query, ...parsed });
};

router.post('/dashboard-projects', requestHandler(handleDashboard));

router.post('/dashboard-cities', requestHandler(handleDashboardCities));

router.post('/project-cities', requestHandler(handleDashboardCities));

router.post('/project-workgroups/:projectId', requestHandler(handleProjectWorkGroups));

router.post('/project-workgroups', requestHandler(handleProjectWorkGroups));

const handleAuditWorkRequest = async (req) => {
    const parsed = parseRequestBodyData(req);
    const { voiceNoteUrl, mediaUrls } = await extractUploadedFilesAndUrls(req);

    const payload = {
        ...parsed,
        ...(voiceNoteUrl ? { voiceNoteUrl } : {}),
        ...(mediaUrls.length > 0 ? { mediaUrls } : {}),
        auditedById: req.user?.id,
        actionById: req.user?.id,
    };
    return workRequestService.auditWorkRequestHistory(req.params.id, payload);
};

router.put('/audit/:id', uploadTicketAttachment.any(), requestHandler(handleAuditWorkRequest));

module.exports = router;
