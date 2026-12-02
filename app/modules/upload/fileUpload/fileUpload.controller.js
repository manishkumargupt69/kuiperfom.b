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


