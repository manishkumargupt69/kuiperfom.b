const router = require('express').Router();
const { requestHandler, ok, created } = require('../../../shared/http/reqHandler');
const workRequestService = require('./workRequest.service');
const authService = require('../../../auth/auth.service');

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
 *
 *     WorkRequest:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *         requestNumber:
 *           type: string
 *           example: WR-20260821-0001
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
 *           example: PENDING
 *         progressPercent:
 *           type: number
 *           example: 0.0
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
 *   name: WorkRequest
 *   description: 3.6 & 4.2 Work Request Management and Work Assigned APIs
 */

router.all('*', authService.validate);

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
    const query = {
        ...req.query,
        ...(req.body || {}),
    };
    const data = await workRequestService.getWorkRequests(query);
    return ok(data, 'Work requests retrieved successfully');
};

const handleGetWorkRequestById = async (req) => {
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

router.get('/', requestHandler(handleGetWorkRequests));
router.post('/search-workRequest', requestHandler(handleGetWorkRequests));

/**
 * @swagger
 * /work-request/{id}:
 *   get:
 *     summary: View Work Request Details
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
 *         description: Work request details
 *
 *   put:
 *     summary: Edit Work Request
 *     tags: [WorkRequest]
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
 *             $ref: '#/components/schemas/WorkRequestUpdate'
 *     responses:
 *       200:
 *         description: Work request updated successfully
 */
router.get('/:id', requestHandler(handleGetWorkRequestById));
router.get('/details-workRequest/:id', requestHandler(handleGetWorkRequestById));

router.put('/:id', requestHandler(handleUpdateWorkRequest));
router.put('/update-workRequest/:id', requestHandler(handleUpdateWorkRequest));

/**
 * @swagger
 * /work-request/{id}/status:
 *   patch:
 *     summary: 4.2 Update Work Request Status / Action Buttons (Started, Completed, Hold, Photo/Video, Voice Note)
 *     tags: [WorkRequest]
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
 *             $ref: '#/components/schemas/WorkRequestStatusUpdate'
 *     responses:
 *       200:
 *         description: Work request status updated successfully
 */
router.patch('/:id/status', requestHandler(handleUpdateStatus));
router.patch('/update-status/:id', requestHandler(handleUpdateStatus));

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
