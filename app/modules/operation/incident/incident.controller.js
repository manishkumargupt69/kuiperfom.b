const router = require('express').Router();
const { requestHandler } = require('../../../shared/http/reqHandler');
const incidentService = require('./incident.service');
const authService = require('../../../auth/auth.service');
const { uploadTicketAttachment } = require('../../../shared/files/multerUploader');
const GCSUploader = require('../../../shared/files/GCSUploader');

const {
    fetchAllData,
    fetchById,
    softDeleteData,
} = require('../../../shared/helpers/masterCreator')({ table: 'OPS_Incident' });

/**
 * @swagger
 * components:
 *   schemas:
 *     Incident:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         incidentNumber:
 *           type: string
 *           example: "INC-20260824-0001"
 *         incidentTypeId:
 *           type: string
 *         incidentSubTypeId:
 *           type: string
 *         displayIncident:
 *           type: string
 *           description: Manual incident name entered by user
 *         title:
 *           type: string
 *         description:
 *           type: string
 *         status:
 *           type: string
 *           example: "PENDING"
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
 *       example:
 *         id: "inc-uuid-123"
 *         incidentNumber: "INC-20260824-0001"
 *         incidentTypeId: "group-uuid-1"
 *         incidentSubTypeId: "subgroup-uuid-2"
 *         displayIncident: "Water leakage near DB box 3"
 *         status: "PENDING"
 *         remarks: "Initial incident report"
 *
 *     IncidentCreate:
 *       type: object
 *       properties:
 *         incidentTypeId:
 *           type: string
 *           description: ID of selected Incident Group / Type master
 *         incidentSubTypeId:
 *           type: string
 *           description: ID of selected Incident Sub Group / Sub Type master
 *         displayIncident:
 *           type: string
 *           description: Manual incident name typed by user
 *         title:
 *           type: string
 *           description: Title or display name of Incident
 *         description:
 *           type: string
 *           description: Detailed description of Incident
 *         assignedToId:
 *           type: string
 *           description: User ID to assign incident to
 *         remarks:
 *           type: string
 *           description: Remarks
 *       example:
 *         incidentTypeId: "group-uuid-1"
 *         incidentSubTypeId: "subgroup-uuid-2"
 *         displayIncident: "Water leakage near DB box 3"
 *         description: "Pipe burst near main valve"
 *         assignedToId: "user-uuid-101"
 *         remarks: "Urgent repair needed"
 *
 *     IncidentUpdate:
 *       type: object
 *       properties:
 *         displayIncident:
 *           type: string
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
 *       example:
 *         title: "Updated: Water leakage in basement"
 *         remarks: "Assigned technician to inspect"
 */

/**
 * @swagger
 * tags:
 *   - name: Incident
 *     description: 3.7 & 4.3 Incident Management APIs
 */

/**
 * @swagger
 * /incident/search-incident:
 *   post:
 *     summary: Search incidents (Fetch All Data)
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
 *                   title: "leakage"
 *               filters:
 *                 type: object
 *                 example:
 *                   status: "PENDING"
 *     responses:
 *       200:
 *         description: List of incidents
 *
 * /incident/details-incident/{id}:
 *   post:
 *     summary: Get incident by ID (Fetch By ID)
 *     tags: [Incident]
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
 *         description: Incident details
 *
 * /incident/add-incident:
 *   post:
 *     summary: 3.7 Create / Report Incident (Supports Photo, Video, Voice Note Upload)
 *     tags: [Incident]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *       - RoleHeader: []
 *       - BranchHeader: []
 *     requestBody:
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               incidentTypeId:
 *                 type: string
 *               incidentSubTypeId:
 *                 type: string
 *               title:
 *                 type: string
 *                 example: "Water leakage in basement"
 *               description:
 *                 type: string
 *               assignedToId:
 *                 type: string
 *               remarks:
 *                 type: string
 *               files:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 *                 description: Upload photo, video, or voice note audio file(s)
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/IncidentCreate'
 *     responses:
 *       201:
 *         description: Incident created successfully
 *
 * /incident/update-incident/{id}:
 *   put:
 *     summary: Edit Incident by ID (Supports Photo, Video, Voice Note Upload)
 *     tags: [Incident]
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
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               title:
 *                 type: string
 *               description:
 *                 type: string
 *               incidentTypeId:
 *                 type: string
 *               incidentSubTypeId:
 *                 type: string
 *               assignedToId:
 *                 type: string
 *               remarks:
 *                 type: string
 *               files:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/IncidentUpdate'
 *     responses:
 *       200:
 *         description: Incident updated successfully
 *
 * /incident/delete-incident/{id}:
 *   delete:
 *     summary: Soft delete incident by ID
 *     tags: [Incident]
 *     security:
 *       - TokenAuth: []
 *       - CompanyHeader: []
 *       - RoleHeader: []
 *       - BranchHeader: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: false
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Incident deleted successfully
 *
 * /incident/history-incident/{id}:
 *   get:
 *     summary: View History Timeline for Incident
 *     tags: [Incident]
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
 *         description: Incident history timeline
 *
 * /incident/action-photo-video/{id}:
 *   put:
 *     summary: Action Button - Upload Photo / Video / Voice Note to Incident
 *     tags: [Incident]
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
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               remarks:
 *                 type: string
 *                 example: "Attached site photos"
 *               files:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 *     responses:
 *       200:
 *         description: Media attached to incident successfully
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
        ...req.body,
        ...bodyData,
        ...(filesMeta ? { filesMeta } : {}),
    };
};

const extractUploadedFilesAndUrls = async (req) => {
    const parsedBody = parseRequestBodyData(req);
    let voiceNoteUrl = parsedBody?.voiceNoteUrl;
    let mediaUrls = Array.isArray(parsedBody?.mediaUrls)
        ? [...parsedBody.mediaUrls]
        : (parsedBody?.mediaUrls ? [parsedBody.mediaUrls] : []);

    let filesMeta = parsedBody?.filesMeta;
    if (typeof filesMeta === 'string') {
        try {
            filesMeta = JSON.parse(filesMeta);
        } catch (e) {}
    }
    const metaArray = Array.isArray(filesMeta)
        ? filesMeta
        : (filesMeta && typeof filesMeta === 'object' ? [filesMeta] : []);

    const files = req.files || (req.file ? [req.file] : []);
    if (files && files.length > 0) {
        const filePaths = files.map((f) => f.path);
        const uploadedResults = await GCSUploader.uploadMultipleToGCS(filePaths, 'incident');

        files.forEach((f, idx) => {
            const resultUrl = uploadedResults[idx]?.publicUrl;
            if (!resultUrl) return;

            const isAudio = (f.mimetype || '').includes('audio') || (f.originalname || '').match(/\.(mp3|wav|m4a|aac|ogg|webm)$/i) || f.fieldname === 'voiceNote' || f.fieldname === 'voiceNoteFile';
            if (isAudio) {
                voiceNoteUrl = resultUrl;
            } else {
                const fileUniqueId = f.originalname?.split('_')[0];
                const matchingMeta = metaArray.find(m => m?.uniqueId === fileUniqueId || m?.id === fileUniqueId || m?.name === f.originalname);

                if (matchingMeta) {
                    mediaUrls.push({
                        url: resultUrl,
                        attachmentUrl: resultUrl,
                        documentType: matchingMeta.documentType || null,
                        documentNumber: matchingMeta.documentNumber || null,
                        description: matchingMeta.description || null,
                        name: matchingMeta.name || f.originalname,
                        uniqueId: matchingMeta.uniqueId || matchingMeta.id || null
                    });
                } else {
                    mediaUrls.push(resultUrl);
                }
            }
        });
    }

    const uniqueMediaUrls = [];
    const seenUrls = new Set();
    for (const item of mediaUrls) {
        const urlStr = typeof item === 'string' ? item : (item?.url || item?.attachmentUrl);
        if (urlStr && !seenUrls.has(urlStr)) {
            seenUrls.add(urlStr);
            uniqueMediaUrls.push(item);
        }
    }

    return { voiceNoteUrl, mediaUrls: uniqueMediaUrls };
};

router.post(['/search-incident', '/search', '/list'], (req, res, next) => {
    req.body = req.body || {};
    if (req.user.role !== "Super Admin") {
        req.body.clientId = req.user.clientId;
        req.body.companyId = req.headers['company'];
    }
    return requestHandler(fetchAllData)(req, res, next);
});

const handleIncidentDetails = (req, res, next) => {
    req.body = req.body || {};
    if (req.user.role !== "Super Admin") {
        req.body.clientId = req.user.clientId;
        req.body.companyId = req.headers['company'];
    }
    return requestHandler(fetchById)(req, res, next);
};

router.post(['/details-incident/:id', '/details/:id', '/details'], handleIncidentDetails);
router.get(['/details-incident/:id', '/details/:id'], handleIncidentDetails);

router.post(['/add-incident', '/create-incident', '/create', '/add'], uploadTicketAttachment.any(), requestHandler(async (req) => {
    const parsed = parseRequestBodyData(req);
    const { voiceNoteUrl, mediaUrls } = await extractUploadedFilesAndUrls(req);
    const payload = {
        ...parsed,
        ...(voiceNoteUrl ? { voiceNoteUrl } : {}),
        ...(mediaUrls.length > 0 ? { mediaUrls } : {}),
        reportedById: req.user?.id,
        companyId: req.headers['company'] || req.user?.companyId,
        clientId: req.user?.clientId,
    };
    return incidentService.createIncident(payload);
}));

router.put(['/update-incident/:id', '/edit-incident/:id', '/update/:id', '/edit/:id'], uploadTicketAttachment.any(), requestHandler(async (req) => {
    const parsed = parseRequestBodyData(req);
    const { voiceNoteUrl, mediaUrls } = await extractUploadedFilesAndUrls(req);
    const payload = {
        ...parsed,
        ...(voiceNoteUrl ? { voiceNoteUrl } : {}),
        ...(mediaUrls.length > 0 ? { mediaUrls } : {}),
        actionById: req.user?.id,
    };
    return incidentService.updateIncident(req.params.id, payload);
}));

router.delete(['/delete-incident/:id?', '/delete/:id?'], requestHandler(softDeleteData));

const handleIncidentHistory = async (req) => {
    const targetId = req.params.id || req.body?.id;
    return incidentService.getIncidentHistory(targetId);
};

router.get(['/history-incident/:id', '/history/:id', '/view-history/:id'], requestHandler(handleIncidentHistory));
router.post(['/history-incident/:id', '/history/:id', '/view-history/:id'], requestHandler(handleIncidentHistory));

router.put(['/action-photo-video/:id', '/action-media/:id', '/photo-video/:id'], uploadTicketAttachment.any(), requestHandler(async (req) => {
    const parsed = parseRequestBodyData(req);
    const { voiceNoteUrl, mediaUrls } = await extractUploadedFilesAndUrls(req);
    const payload = {
        ...parsed,
        ...(voiceNoteUrl ? { voiceNoteUrl } : {}),
        ...(mediaUrls.length > 0 ? { mediaUrls } : {}),
        actionById: req.user?.id,
    };
    return incidentService.addPhotoVideo(req.params.id, payload);
}));

module.exports = router;

