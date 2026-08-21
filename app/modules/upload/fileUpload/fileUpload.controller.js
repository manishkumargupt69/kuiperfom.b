const router = require('express').Router();
const { requestHandler, ok } = require("../../../shared/http/reqHandler");
const authService = require("../../../auth/auth.service");
const swagger = require('../../../../docs/swagger');

const excelService = require('../../../shared/reporting/excelService');
const { getLabel, Label } = require('../../../../labels/label');
const { uploadExcel } = require('../../../shared/files/multerUploader');
const prisma = require('../../../shared/prisma/prisma');
const AppError = require('../../../shared/errors/AppError');

router.all('*', authService.validate);

/**
 * @swagger
 * components:
 *   securitySchemes:
 *     TokenAuth:
 *       type: apiKey
 *       in: header
 *       name: Authorization
 *       description: Enter token directly (no "Bearer" prefix)
 *   schemas:
 *     fileUpload:
 *       type: object
 *       required:
 *         - processType
 *         - file
 *       properties:
 *         processType:
 *           type: string
 *         file:
 *           type: string
 *       example:
 *         processType: "TEST"
 *         file: "file"
 *     fileUploadCreate:
 *       type: object
 *       required:
 *         - processType
 *         - file
 *       properties:
 *         processType:
 *           type: string
 *         file:
 *           type: string
 *       example:
 *         processType: "TEST"
 *         file: "file"
 *     fileUploadUpdate:
 *       type: object
 *       required:
 *         - processType
 *         - file
 *       properties:
 *         processType:
 *           type: string
 *         file:
 *           type: string
 *       example:
 *         processType: "TEST"
 *         file: "file"
 *
 * /fileUpload/fileupload:
 *   post:
 *     summary: Import fileUpload from Excel/CSV file
 *     tags: [FileUpload]
 *     consumes:
 *       - multipart/form-data
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - file
 *               - processType
 *             properties:
 *               file:
 *                 type: string
 *                 format: binary
 *                 description: The Excel file to upload.
 *               processType:
 *                 type: string
 *                 description: The type of process the data relates to.
 *     responses:
 *       200:
 *         description: File uploaded and data stored successfully.
 *       400:
 *         description: File not found or invalid data.
 *       500:
 *         description: Internal server error.
 */

/**
 * @swagger
 * tags:
 *   name: FileUpload
 *   description: FileUpload management APIs
 */

router.post('/fileupload', uploadExcel.single('file'), requestHandler(async (req) => {
    const { file } = req;
    const lang = req.cookies?.lang || 'en';
    const processType = req.body.processType;

    if (!file) throw AppError.badRequest(getLabel(lang, Label.FILE_NOT_FOUND));

    const spreadsheetRows = await excelService.readExcelFile(file.path);

    if (!spreadsheetRows.length) throw AppError.notFound(getLabel(lang, Label.DATA_NOT_FOUND));

    const stagingRows = [];

    for (const row of spreadsheetRows) {
        try {
            stagingRows.push({
                processType,
                rawData: row,
                clientId: req.user?.clientId ?? 1000,
                createdBy: req.user?.name || "",
                createdByRole: req.user?.role ?? "",
                createdById: req.user?.id ?? "",
                status: 'success',
                errorMessage: null
            });
        } catch (rowError) {
            stagingRows.push({
                processType,
                rawData: row,
                clientId: req.user?.clientId ?? 1000,
                createdBy: req.user?.name || "",
                createdByRole: req.user?.role || "",
                createdById: req.user?.id || "",
                status: 'error',
                errorMessage: rowError.message
            });
        }
    }

    await prisma.Temp.createMany({ data: stagingRows });

    const successCount = stagingRows.filter((row) => row.status === 'success').length;
    const errorCount = stagingRows.length - successCount;

    return ok({
        recordsInserted: successCount,
        recordsFailed: errorCount
    }, getLabel(lang, Label.UPLOAD_SUCCESS));
}));

const { uploadImage } = require('../../../shared/files/multerUploader');
const GCSUploader = require('../../../shared/files/GCSUploader');

/**
 * @swagger
 * /fileupload/media:
 *   post:
 *     summary: Upload Photos, Videos, or Voice Notes (Returns URLs to pass in mediaUrls / voiceNoteUrl)
 *     tags: [FileUpload]
 *     security:
 *       - TokenAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - files
 *             properties:
 *               files:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 *                 description: Select photo, video, or audio files to upload.
 *               folder:
 *                 type: string
 *                 default: "work-request"
 *                 description: Folder category (e.g. work-request, incident).
 *     responses:
 *       200:
 *         description: Media uploaded successfully.
 */
router.post('/media', uploadImage.array('files'), requestHandler(async (req) => {
    const files = req.files || (req.file ? [req.file] : []);
    if (!files || files.length === 0) {
        throw AppError.badRequest('No file(s) provided for upload');
    }

    const folder = req.body.folder || 'work-request';
    const uploadedResults = await GCSUploader.uploadMultipleToGCS(
        files.map((f) => f.path),
        folder
    );

    const urls = uploadedResults.map((res) => res.publicUrl);

    return ok({
        urls,
        files: uploadedResults,
    }, 'Media uploaded successfully');
}));

module.exports = router;


