const router = require('express').Router();
const { requestHandler } = require('../../../shared/http/reqHandler');
const projectHeaderService = require('./projectHeader.service');
const authService = require('../../../auth/auth.service');
const { uploadTicketAttachment } = require('../../../shared/files/multerUploader');
const GCSUploader = require('../../../shared/files/GCSUploader');
const {
    validateCreateProjectPayload,
    validateAddWorkItemPayload,
} = require('./projectHeader.validator');

/**
 * @swagger
 * components:
 *   schemas:
 *     ProjectHeaderCreate:
 *       type: object
 *       required:
 *         - projectName
 *         - companyId
 *         - cityId
 *       properties:
 *         projectName:
 *           type: string
 *           example: "HVAC & Electrical Installation Project"
 *         companyId:
 *           type: string
 *           example: "company-uuid-101"
 *         cityId:
 *           type: string
 *           example: "city-uuid-202"
 *         startDate:
 *           type: string
 *           format: date-time
 *         targetCompletionDate:
 *           type: string
 *           format: date-time
 *         remarks:
 *           type: string
 *           example: "Main site installation"
 *
 *     WorkItemAdd:
 *       type: object
 *       required:
 *         - projectId
 *         - workGroupId
 *         - workSubGroupId
 *         - workItemId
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
 *         remarks:
 *           type: string
 *         assignedUserIds:
 *           type: array
 *           items:
 *             type: string
 *           example: ["user-uuid-1", "user-uuid-2"]
 *
 *     AssignUsersPayload:
 *       type: object
 *       required:
 *         - assignedUserIds
 *       properties:
 *         assignedUserIds:
 *           type: array
 *           items:
 *             type: string
 *           example: ["user-uuid-1", "user-uuid-2"]
 */

router.all('*', authService.validate);

const extractUploadedFilesAndUrls = async (req) => {
    let voiceNoteUrl = req.body?.voiceNoteUrl;
    let mediaUrls = Array.isArray(req.body?.mediaUrls) ? req.body.mediaUrls : (req.body?.mediaUrls ? [req.body.mediaUrls] : []);

    const files = req.files || (req.file ? [req.file] : []);
    if (files && files.length > 0) {
        const filePaths = files.map((f) => f.path);
        const uploadedResults = await GCSUploader.uploadMultipleToGCS(filePaths, 'project-work-item');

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
 * /project-header/add-project:
 *   post:
 *     summary: Create Project Header with optional Work Items
 *     tags: [ProjectHeader]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ProjectHeaderCreate'
 *     responses:
 *       200:
 *         description: Project Header created successfully
 */
router.post('/add-project', requestHandler(async (req) => {
    validateCreateProjectPayload(req.body);
    const payload = {
        ...req.body,
        createdById: req.user?.id,
        companyId: req.body.companyId || req.headers['company'] || req.user?.companyId,
        clientId: req.user?.clientId,
    };
    return projectHeaderService.createProject(payload);
}));

const {
    fetchAllData,
    fetchById,
    softDeleteData,
} = require('../../../shared/helpers/masterCreator')({ table: 'OPS_Project_Header' });

/**
 * @swagger
 * /project-header/search-project:
 *   post:
 *     summary: Search / List Project Headers
 *     tags: [ProjectHeader]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *     responses:
 *       200:
 *         description: List of projects with pagination
 */
router.post('/search-project', (req, res, next) => {
    req.body = req.body || {};
    if (req.user.role !== 'Super Admin') {
        req.body.clientId = [req.user.clientId, 1000];
        req.body.companyId = [req.headers['company'], ''];
    }
    return requestHandler(fetchAllData)(req, res, next);
});

/**
 * @swagger
 * /project-header/details-project/{id}:
 *   post:
 *     summary: Get Project Header Details by ID
 *     tags: [ProjectHeader]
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
 *         description: Project header details with linked work items & assigned users
 */
router.post(['/details-project/:id', '/details-project'], (req, res, next) => {
    req.body = req.body || {};
    if (req.user.role !== 'Super Admin') {
        req.body.clientId = [req.user.clientId, 1000];
        req.body.companyId = [req.headers['company'], ''];
    }
    return requestHandler(fetchById)(req, res, next);
});

/**
 * @swagger
 * /project-header/update-project/{id}:
 *   put:
 *     summary: Update Project Header
 *     tags: [ProjectHeader]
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
 *         description: Project updated successfully
 */
router.put('/update-project/:id', requestHandler(async (req) => {
    return projectHeaderService.updateProject(req.params.id, req.body, req.user);
}));

/**
 * @swagger
 * /project-header/delete-project/{id}:
 *   delete:
 *     summary: Delete Project Header
 *     tags: [ProjectHeader]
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
 *         description: Project deleted successfully
 */
router.delete('/delete-project/:id', requestHandler(async (req) => {
    return projectHeaderService.deleteProject(req.params.id);
}));

/**
 * @swagger
 * /project-header/add-work-item:
 *   post:
 *     summary: Add Work Item under Project Header
 *     tags: [ProjectHeader]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/WorkItemAdd'
 *     responses:
 *       200:
 *         description: Work item added to project successfully
 */
router.post('/add-work-item', requestHandler(async (req) => {
    validateAddWorkItemPayload(req.body);
    const payload = {
        ...req.body,
        createdById: req.user?.id,
        clientId: req.user?.clientId,
    };
    return projectHeaderService.addWorkItemToProject(payload);
}));

/**
 * @swagger
 * /project-header/assign-users/{workItemId}:
 *   post:
 *     summary: Assign / Multi-Assign Users (Mechanics/Technicians) to Work Item
 *     tags: [ProjectHeader]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *     parameters:
 *       - name: workItemId
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/AssignUsersPayload'
 *     responses:
 *       200:
 *         description: Users assigned successfully
 */
router.post('/assign-users/:workItemId', requestHandler(async (req) => {
    const userIds = req.body.assignedUserIds || req.body.userIds || req.body.assignedToUserId;
    return projectHeaderService.assignUsersToWorkItem(req.params.workItemId, userIds, req.user?.id);
}));

/**
 * @swagger
 * /project-header/action-start/{workItemId}:
 *   put:
 *     summary: Action Button - Start Work Item (Status -> STARTED)
 *     tags: [ProjectHeader]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *     parameters:
 *       - name: workItemId
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Work item started successfully
 */
router.put('/action-start/:workItemId', uploadTicketAttachment.any(), requestHandler(async (req) => {
    const { voiceNoteUrl, mediaUrls } = await extractUploadedFilesAndUrls(req);
    const payload = {
        ...req.body,
        ...(voiceNoteUrl ? { voiceNoteUrl } : {}),
        ...(mediaUrls.length > 0 ? { mediaUrls } : {}),
        actionById: req.user?.id,
    };
    return projectHeaderService.startWorkItem(req.params.workItemId, payload);
}));

/**
 * @swagger
 * /project-header/action-hold/{workItemId}:
 *   put:
 *     summary: Action Button - Hold Work Item (Status -> HOLD)
 *     tags: [ProjectHeader]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *     parameters:
 *       - name: workItemId
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Work item placed on hold
 */
router.put('/action-hold/:workItemId', uploadTicketAttachment.any(), requestHandler(async (req) => {
    const { voiceNoteUrl, mediaUrls } = await extractUploadedFilesAndUrls(req);
    const payload = {
        ...req.body,
        ...(voiceNoteUrl ? { voiceNoteUrl } : {}),
        ...(mediaUrls.length > 0 ? { mediaUrls } : {}),
        actionById: req.user?.id,
    };
    return projectHeaderService.holdWorkItem(req.params.workItemId, payload);
}));

/**
 * @swagger
 * /project-header/action-resume/{workItemId}:
 *   put:
 *     summary: Action Button - Resume Work Item (Status -> STARTED)
 *     tags: [ProjectHeader]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *     parameters:
 *       - name: workItemId
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Work item resumed
 */
router.put('/action-resume/:workItemId', uploadTicketAttachment.any(), requestHandler(async (req) => {
    const { voiceNoteUrl, mediaUrls } = await extractUploadedFilesAndUrls(req);
    const payload = {
        ...req.body,
        ...(voiceNoteUrl ? { voiceNoteUrl } : {}),
        ...(mediaUrls.length > 0 ? { mediaUrls } : {}),
        actionById: req.user?.id,
    };
    return projectHeaderService.resumeWorkItem(req.params.workItemId, payload);
}));

/**
 * @swagger
 * /project-header/action-complete/{workItemId}:
 *   put:
 *     summary: Action Button - Complete Work Item (Status -> COMPLETED)
 *     tags: [ProjectHeader]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *     parameters:
 *       - name: workItemId
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Work item completed
 */
router.put('/action-complete/:workItemId', uploadTicketAttachment.any(), requestHandler(async (req) => {
    const { voiceNoteUrl, mediaUrls } = await extractUploadedFilesAndUrls(req);
    const payload = {
        ...req.body,
        ...(voiceNoteUrl ? { voiceNoteUrl } : {}),
        ...(mediaUrls.length > 0 ? { mediaUrls } : {}),
        actionById: req.user?.id,
    };
    return projectHeaderService.completeWorkItem(req.params.workItemId, payload);
}));

/**
 * @swagger
 * /project-header/history/{workItemId}:
 *   get:
 *     summary: View Action History Timeline for Work Item
 *     tags: [ProjectHeader]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *     parameters:
 *       - name: workItemId
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Timeline history of actions taken on work item
 */
router.get('/history/:workItemId', requestHandler(async (req) => {
    return projectHeaderService.getWorkItemHistory(req.params.workItemId);
}));

/**
 * @swagger
 * /project-header/dashboard:
 *   get:
 *     summary: 4.2 Dashboard - List of work projects assigned to current user
 *     tags: [ProjectHeader]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *     responses:
 *       200:
 *         description: List of assigned work projects with work group count
 */
const handleDashboard = async (req) => {
    return projectHeaderService.getDashboardProjects(req.user, { ...req.query, ...req.body });
};
router.get('/dashboard', requestHandler(handleDashboard));
router.post('/dashboard', requestHandler(handleDashboard));

/**
 * @swagger
 * /project-header/project-workgroups/{projectId}:
 *   get:
 *     summary: 4.3 Work Group Assigned Display - Header Info & Work Groups
 *     tags: [ProjectHeader]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *     parameters:
 *       - name: projectId
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Client Name, Project Name, City, Start Date, and Work Groups
 */
const handleProjectWorkGroups = async (req) => {
    const projectId = req.params.projectId || req.body?.projectId || req.query?.projectId;
    return projectHeaderService.getProjectWorkGroups(projectId, req.user, { ...req.query, ...req.body });
};
router.get('/project-workgroups/:projectId', requestHandler(handleProjectWorkGroups));
router.get('/project-workgroups', requestHandler(handleProjectWorkGroups));
router.post('/project-workgroups/:projectId?', requestHandler(handleProjectWorkGroups));

module.exports = router;
