const router = require('express').Router();
const { requestHandler, ok, created } = require('../../../shared/http/reqHandler');
const workRequestService = require('./workRequest.service');
const authService = require('../../../auth/auth.service');
const { uploadTicketAttachment } = require('../../../shared/files/multerUploader');
const GCSUploader = require('../../../shared/files/GCSUploader');
const AppError = require('../../../shared/errors/AppError');

/**
 * @swagger
 * components:
 *   schemas:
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
 *         mediaUrls:
 *           type: array
 *           items:
 *             type: string
 *           description: Array of photo/video URLs
 *         voiceNoteUrl:
 *           type: string
 *           description: Voice note audio file URL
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
 *         mediaUrls:
 *           type: array
 *           items:
 *             type: string
 *         voiceNoteUrl:
 *           type: string
 *
 *     ActionStartRequest:
 *       type: object
 *       properties:
 *         progressPercent:
 *           type: number
 *           format: float
 *           example: 25.0
 *           description: Progress percentage when starting work
 *         remarks:
 *           type: string
 *           example: "Started work on site"
 *         mediaUrls:
 *           type: array
 *           items:
 *             type: string
 *           description: Photo/Video URLs captured upon start
 *         voiceNoteUrl:
 *           type: string
 *           description: Voice note URL
 *
 *     ActionCompleteRequest:
 *       type: object
 *       properties:
 *         remarks:
 *           type: string
 *           example: "Work completed successfully"
 *         mediaUrls:
 *           type: array
 *           items:
 *             type: string
 *           description: Completion photo/video evidence URLs
 *         voiceNoteUrl:
 *           type: string
 *           description: Completion voice note URL
 *
 *     ActionHoldRequest:
 *       type: object
 *       properties:
 *         remarks:
 *           type: string
 *           example: "Waiting for spare parts"
 *         progressPercent:
 *           type: number
 *           format: float
 *           example: 50.0
 *         mediaUrls:
 *           type: array
 *           items:
 *             type: string
 *         voiceNoteUrl:
 *           type: string
 *
 *     ActionResumeRequest:
 *       type: object
 *       properties:
 *         remarks:
 *           type: string
 *           example: "Resuming work"
 *         progressPercent:
 *           type: number
 *           format: float
 *           example: 50.0
 *         mediaUrls:
 *           type: array
 *           items:
 *             type: string
 *         voiceNoteUrl:
 *           type: string
 *
 *     ActionPhotoVideoRequest:
 *       type: object
 *       required:
 *         - mediaUrls
 *       properties:
 *         mediaUrls:
 *           type: array
 *           items:
 *             type: string
 *           example: ["https://storage.googleapis.com/bucket/photo1.jpg"]
 *           description: Array of photo or video URLs to attach
 *         remarks:
 *           type: string
 *           example: "Attached work progress photos"
 *
 *     ActionVoiceNoteRequest:
 *       type: object
 *       required:
 *         - voiceNoteUrl
 *       properties:
 *         voiceNoteUrl:
 *           type: string
 *           example: "https://storage.googleapis.com/bucket/audio.mp3"
 *           description: Voice note audio file URL to attach
 *         remarks:
 *           type: string
 *           example: "Attached voice note explanation"
 *
 *     WorkRequestStatusUpdate:
 *       type: object
 *       required:
 *         - status
 *       properties:
 *         status:
 *           type: string
 *           enum: [PENDING, STARTED, COMPLETED, HOLD]
 *           description: New status of work request
 *         progressPercent:
 *           type: number
 *           format: float
 *           example: 50.0
 *           description: Work completion percentage (0 - 100)
 *         remarks:
 *           type: string
 *           description: Enter remarks or progress updates
 *         mediaUrls:
 *           type: array
 *           items:
 *             type: string
 *           description: Uploaded photo or video URLs
 *         voiceNoteUrl:
 *           type: string
 *           description: Voice note audio URL
 */

/**
 * @swagger
 * tags:
 *   name: WorkRequest
 *   description: 3.6 & 4.2 Work Request Management and Action Button APIs
 */

router.all('*', authService.validate);

const { fetchAllData, fetchById } = require('../../../shared/helpers/masterCreator')({ table: 'OPS_Work_Request' });

const handleCreateWorkRequest = async (req) => {
    const payload = {
        ...req.body,
        createdById: req.user?.id,
        companyId: req.headers['company'] || req.user?.companyId,
        clientId: req.user?.clientId,
    };
    const data = await workRequestService.createWorkRequest(payload);
    return created(data, 'Work request created successfully');
};

const handleGetWorkRequests = async (req) => {
    if (req.body && (req.body.page || req.body.limit || req.body.search || req.body.filters || req.body.select || req.body.include)) {
        return fetchAllData(req);
    }
    const query = {
        ...req.query,
        ...(req.body || {}),
    };
    const data = await workRequestService.getWorkRequests(query);
    return ok(data, 'Work requests retrieved successfully');
};

const handleGetWorkRequestById = async (req) => {
    if (req.body && (req.body.select || req.body.include)) {
        return fetchById(req, req.params.id);
    }
    const data = await workRequestService.getWorkRequestById(req.params.id);
    return ok(data, 'Work request details retrieved successfully');
};

const handleUpdateWorkRequest = async (req) => {
    const payload = {
        ...req.body,
        actionById: req.user?.id,
    };
    const data = await workRequestService.updateWorkRequest(req.params.id, payload);
    return ok(data, 'Work request updated successfully');
};

const handleUpdateStatus = async (req) => {
    const payload = {
        ...req.body,
        actionById: req.user?.id,
    };
    const data = await workRequestService.updateWorkRequestStatus(req.params.id, payload);
    return ok(data, 'Work request status updated successfully');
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

const handleStartWorkRequest = async (req) => {
    const { voiceNoteUrl, mediaUrls } = await extractUploadedFilesAndUrls(req);
    const payload = {
        ...req.body,
        ...(voiceNoteUrl ? { voiceNoteUrl } : {}),
        ...(mediaUrls.length > 0 ? { mediaUrls } : {}),
        actionById: req.user?.id,
    };
    const data = await workRequestService.startWorkRequest(req.params.id, payload);
    return ok(data, 'Work request marked as STARTED');
};

const handleCompleteWorkRequest = async (req) => {
    const { voiceNoteUrl, mediaUrls } = await extractUploadedFilesAndUrls(req);
    const payload = {
        ...req.body,
        ...(voiceNoteUrl ? { voiceNoteUrl } : {}),
        ...(mediaUrls.length > 0 ? { mediaUrls } : {}),
        actionById: req.user?.id,
    };
    const data = await workRequestService.completeWorkRequest(req.params.id, payload);
    return ok(data, 'Work request marked as COMPLETED');
};

const handleHoldWorkRequest = async (req) => {
    const { voiceNoteUrl, mediaUrls } = await extractUploadedFilesAndUrls(req);
    const payload = {
        ...req.body,
        ...(voiceNoteUrl ? { voiceNoteUrl } : {}),
        ...(mediaUrls.length > 0 ? { mediaUrls } : {}),
        actionById: req.user?.id,
    };
    const data = await workRequestService.holdWorkRequest(req.params.id, payload);
    return ok(data, 'Work request marked as HOLD');
};

const handleResumeWorkRequest = async (req) => {
    const { voiceNoteUrl, mediaUrls } = await extractUploadedFilesAndUrls(req);
    const payload = {
        ...req.body,
        ...(voiceNoteUrl ? { voiceNoteUrl } : {}),
        ...(mediaUrls.length > 0 ? { mediaUrls } : {}),
        actionById: req.user?.id,
    };
    const data = await workRequestService.resumeWorkRequest(req.params.id, payload);
    return ok(data, 'Work request RESUMED successfully');
};

const handleAddPhotoVideo = async (req) => {
    const { mediaUrls } = await extractUploadedFilesAndUrls(req);
    const payload = {
        ...req.body,
        ...(mediaUrls.length > 0 ? { mediaUrls } : {}),
        actionById: req.user?.id,
    };
    const data = await workRequestService.addPhotoVideo(req.params.id, payload);
    return ok(data, 'Photo/Video attached successfully');
};

const handleAddVoiceNote = async (req) => {
    const { voiceNoteUrl } = await extractUploadedFilesAndUrls(req);
    const payload = {
        ...req.body,
        ...(voiceNoteUrl ? { voiceNoteUrl } : {}),
        actionById: req.user?.id,
    };
    const data = await workRequestService.addVoiceNote(req.params.id, payload);
    return ok(data, 'Voice Note attached successfully');
};

const handleGetHistory = async (req) => {
    const data = await workRequestService.getWorkRequestHistory(req.params.id);
    return ok(data, 'Work request history retrieved successfully');
};

/**
 * @swagger
 * /work-request:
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
 *   get:
 *     summary: 4.2 Work Assigned List / Search Work Requests
 *     tags: [WorkRequest]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *       - RoleHeader: []
 *       - BranchHeader: []
 *     parameters:
 *       - name: assignedToUserId
 *         in: query
 *         schema:
 *           type: string
 *         description: Filter work items assigned to current user
 *       - name: createdById
 *         in: query
 *         schema:
 *           type: string
 *       - name: status
 *         in: query
 *         schema:
 *           type: string
 *           enum: [PENDING, STARTED, COMPLETED, HOLD]
 *       - name: workGroupId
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
 *         description: Work requests retrieved successfully
 */
router.post('/', requestHandler(handleCreateWorkRequest));
router.post('/add-workRequest', requestHandler(handleCreateWorkRequest));
router.post('/add-work-request', requestHandler(handleCreateWorkRequest));

router.get('/', requestHandler(handleGetWorkRequests));
router.post('/search', requestHandler(handleGetWorkRequests));
router.post('/search-workRequest', requestHandler(handleGetWorkRequests));
router.post('/search-work-request', requestHandler(handleGetWorkRequests));

router.get('/:id', requestHandler(handleGetWorkRequestById));
router.get('/details-workRequest/:id', requestHandler(handleGetWorkRequestById));
router.get('/details-work-request/:id', requestHandler(handleGetWorkRequestById));
router.post('/details-workRequest/:id', requestHandler(handleGetWorkRequestById));
router.post('/details-work-request/:id', requestHandler(handleGetWorkRequestById));

router.put('/:id', requestHandler(handleUpdateWorkRequest));
router.put('/update-workRequest/:id', requestHandler(handleUpdateWorkRequest));
router.put('/update-work-request/:id', requestHandler(handleUpdateWorkRequest));

router.patch('/:id/status', requestHandler(handleUpdateStatus));
router.patch('/update-status/:id', requestHandler(handleUpdateStatus));
router.put('/update-status/:id', requestHandler(handleUpdateStatus));
router.put('/update-status-workRequest/:id', requestHandler(handleUpdateStatus));
router.put('/update-status-work-request/:id', requestHandler(handleUpdateStatus));

/**
 * @swagger
 * /work-request/action/start/{id}:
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
 *                 description: Start action remarks
 *               progressPercent:
 *                 type: number
 *                 description: Work completion percentage
 *               files:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 *                 description: Upload photo, video, or audio file(s)
 *     responses:
 *       200:
 *         description: Work request marked as STARTED
 */
router.put('/action/start/:id', uploadTicketAttachment.any(), requestHandler(handleStartWorkRequest));
router.put('/action-start/:id', uploadTicketAttachment.any(), requestHandler(handleStartWorkRequest));

/**
 * @swagger
 * /work-request/action/resume/{id}:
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
 *                 description: Resume action remarks
 *               progressPercent:
 *                 type: number
 *                 description: Work completion percentage
 *               files:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 *                 description: Upload photo, video, or audio file(s)
 *     responses:
 *       200:
 *         description: Work request resumed successfully
 */
router.put('/action/resume/:id', uploadTicketAttachment.any(), requestHandler(handleResumeWorkRequest));
router.put('/action-resume/:id', uploadTicketAttachment.any(), requestHandler(handleResumeWorkRequest));

/**
 * @swagger
 * /work-request/action/hold/{id}:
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
 *                 description: Reason for holding work
 *               progressPercent:
 *                 type: number
 *                 description: Work completion percentage
 *               files:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 *                 description: Upload photo, video, or audio file(s)
 *     responses:
 *       200:
 *         description: Work request marked as HOLD
 */
router.put('/action/hold/:id', uploadTicketAttachment.any(), requestHandler(handleHoldWorkRequest));
router.put('/action-hold/:id', uploadTicketAttachment.any(), requestHandler(handleHoldWorkRequest));

/**
 * @swagger
 * /work-request/action/complete/{id}:
 *   put:
 *     summary: Action Button - Complete Work Request (Status -> COMPLETED, Progress 100%)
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
 *                 description: Completion remarks
 *               files:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 *                 description: Upload completion photo, video, or voice note file(s)
 *     responses:
 *       200:
 *         description: Work request marked as COMPLETED
 */
router.put('/action/complete/:id', uploadTicketAttachment.any(), requestHandler(handleCompleteWorkRequest));
router.put('/action-complete/:id', uploadTicketAttachment.any(), requestHandler(handleCompleteWorkRequest));

/**
 * @swagger
 * /work-request/action/photo-video/{id}:
 *   put:
 *     summary: Action Button - Upload Photo / Video File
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
 *                 description: Photo/Video remarks
 *               files:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 *                 description: Select photo or video files from disk
 *     responses:
 *       200:
 *         description: Photo/Video attached successfully
 */
router.put('/action/photo-video/:id', uploadTicketAttachment.any(), requestHandler(handleAddPhotoVideo));
router.put('/action-photo-video/:id', uploadTicketAttachment.any(), requestHandler(handleAddPhotoVideo));
router.put('/action-media/:id', uploadTicketAttachment.any(), requestHandler(handleAddPhotoVideo));

/**
 * @swagger
 * /work-request/action/voice-note/{id}:
 *   put:
 *     summary: Action Button - Upload Voice Note Audio File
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
 *                 description: Voice note remarks
 *               files:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 *                 description: Select voice note audio file (.mp3, .wav, .m4a) from disk
 *     responses:
 *       200:
 *         description: Voice note attached successfully
 */
router.put('/action/voice-note/:id', uploadTicketAttachment.any(), requestHandler(handleAddVoiceNote));
router.put('/action-voice-note/:id', uploadTicketAttachment.any(), requestHandler(handleAddVoiceNote));

/**
 * @swagger
 * /work-request/{id}/history:
 *   get:
 *     summary: View History Timeline for Work Request
 *     tags: [WorkRequest]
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
 *         description: Work request history timeline
 */
router.get('/:id/history', requestHandler(handleGetHistory));
router.get('/history-workRequest/:id', requestHandler(handleGetHistory));

module.exports = router;
