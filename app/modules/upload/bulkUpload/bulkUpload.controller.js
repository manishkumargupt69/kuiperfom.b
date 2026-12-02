const router = require('express').Router();
const bulkUploadService = require('./bulkUpload.service');
const authService = require('../../../auth/auth.service');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { requestHandler, ok } = require('../../../shared/http/reqHandler');
const AppError = require('../../../shared/errors/AppError');

const {
    fetchAllData,
} = require("../../../shared/helpers/masterCreator")({table:'UPLOAD_BulkUpload'})


const storage = multer.diskStorage({
    destination(req, file, cb) {
        const uploadDir = path.join(__dirname, '../../../../files/temp');
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },
    filename(req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const ext = path.extname(file.originalname);
        cb(null, file.fieldname + '-' + uniqueSuffix + ext);
    }
});

const upload = multer({
    storage,
    fileFilter(req, file, cb) {
        if (
            file.mimetype.includes('excel') ||
            file.mimetype.includes('spreadsheet') ||
            file.mimetype === 'text/csv' ||
            file.originalname.endsWith('.csv') ||
            file.originalname.endsWith('.xlsx')
        ) {
            cb(null, true);
        } else {
            cb(AppError.badRequest('Only Excel and CSV files are allowed'));
        }
    }
});

const bulkUploadMiddleware = upload.fields([
    { name: 'files', maxCount: 1 }
]);

function parseJsonField(value, fieldName) {
    if (value === undefined || value === null || value === '') {
        return {};
    }

    if (typeof value === 'object') {
        return value;
    }

    try {
        return JSON.parse(value);
    } catch {
        throw AppError.badRequest(`${fieldName} must be valid JSON`);
    }
}

function getUploadedFile(req) {
    if (Array.isArray(req.files?.files) && req.files.files[0]) {
        return req.files.files[0];
    }

    return null;
}

router.all('*', authService.validate);

router.post('/search-bulkUpload' , (req, res, next) => {
    if(req.user.role !== "Super Admin"){
        req.body.clientId = req.user.clientId;
    }
    return requestHandler(fetchAllData)(req, res, next);
});

router.post('/sample-download', requestHandler(async (req) => {
    const subComponentName = req.body?.subComponentName || req.body?.SubComponentName;
    const componentName = req.body?.componentName || req.body?.ComponentName;
    const subModuleName = req.body?.subModuleName || req.body?.SubModuleName;

    const result = await bulkUploadService.sampleExcelDownload(subComponentName, componentName, subModuleName);
    return ok({
        fileUrl: result.fileUrl
    }, 'Sample Excel generated successfully');
}));

router.post('/upload-excel', bulkUploadMiddleware, requestHandler(async (req) => {
    const uploadedFile = getUploadedFile(req);
    if (!uploadedFile) {
        throw AppError.badRequest('No files uploaded');
    }

    const parsedData = parseJsonField(req.body.data, 'data') || {};
    const subComponentName = parsedData.subComponentName || parsedData.SubComponentName;
    const componentName = parsedData.componentName || parsedData.ComponentName;
    const subModuleName = parsedData.subModuleName || parsedData.SubModuleName;

    if (!componentName && !subComponentName && !subModuleName) {
        throw AppError.badRequest('componentName, subComponentName, or subModuleName is required');
    }

    const filePath  = uploadedFile.path;
    const fileExt   = path.extname(uploadedFile.originalname).toLowerCase();
    const companyId = req.headers.company;
    const body = {
        componentName: subComponentName || componentName || subModuleName,
        subComponentName,
        componentNameRaw: componentName,
        subModuleName,
        clientId:      req.user?.clientId,
        createdBy:     req.user?.name,
        createdById:   req.user?.id,
        createdByRole: req.user?.role,
        companyId,
        fileType: fileExt
    };

    // ── Phase 1: VERIFY ──────────────────────────────────────────────────────
    // Parse Excel, check headers, validate mandatory fields + data types.
    // Stops here and returns error if any row fails structural checks.
    const verifyResult = await bulkUploadService.verifyExcel({ filePath, body });
    const { tempId, bulkUploadId } = verifyResult;

    // ── Phase 2: VALIDATE ────────────────────────────────────────────────────
    // DB-lookup mapping + per-component business rules.
    // If any row has errors → return validated_with_errors (no proceed).
    const validateResult = await bulkUploadService.validateRows(tempId, companyId);

    // ── Phase 3: PROCEED ─────────────────────────────────────────────────────
    // All rows are clean → batch-write to the main table.
    const batchSize    = parseInt(req.query.batchSize, 10) || 10;
    const replace      = parsedData.replace === true;
    const proceedResult = await bulkUploadService.triggerBulkUploadProcessing(tempId, companyId, {
        batchSize,
        replace
    });

    return ok({
        phase:        validateResult.validate ? 'proceed' : 'partial_proceed',
        status:       proceedResult.status,
        bulkUploadId,
        tempId,
        totalRows:    proceedResult.totalRows,
        successCount: proceedResult.successCount,
        errorCount:   proceedResult.errorCount,
        rows:         proceedResult.errorCount ? validateResult.rows : undefined
    }, proceedResult.message);
}));

router.get('/download/file/:id', requestHandler(async (req) => {
    const result = await bulkUploadService.getBulkUploadFileForDownload(req.params.id, req.user);
    return ok(result);
}));

// Phase 2: VALIDATE — DB lookups + component business rules
router.post('/validate/:tempId', requestHandler(async (req) => {
    const result = await bulkUploadService.validateRows(req.params.tempId, req.headers.company);
    return ok(result, result.message);
}));

router.get('/download/temp/:id', requestHandler(async (req) => {
    const result = await bulkUploadService.generateErrorExcel(req.params.id);
    return ok(result);
}));

// Phase 3: PROCEED — batch write to main table (requires validate=true, guard enforced in service)
router.post('/process-batch/:tempId', requestHandler(async (req) => {
    const tempId = req.params.tempId;
    const companyId = req.headers.company;
    const batchSize = parseInt(req.query.batchSize, 10) || 10;
    const replace = req.body && typeof req.body.replace === 'boolean' ? req.body.replace : false;
    const result = await bulkUploadService.triggerBulkUploadProcessing(tempId, companyId, {
        batchSize,
        replace
    });
    return ok(result);
}));

router.put('/temp/update-and-process-rows/:tempId', requestHandler(async (req) => {
    const tempId = req.params.tempId;
    const companyId = req.headers.company;
    const rows = Array.isArray(req.body)
        ? req.body
        : (req.body?.rows || (req.body?.row ? [req.body.row] : (req.body?.rowIndex !== undefined ? [req.body] : req.body)));
    const result = await bulkUploadService.updateAndProcessRows(tempId, rows, companyId);
    return ok(result);
}));

router.delete('/temp/rows/:tempId', requestHandler(async (req) => {
    const result = await bulkUploadService.deleteTempRows(
        req.params.tempId,
        req.body?.rowIndexes,
        req.user
    );
    return ok(result);
}));

router.get('/temp/:tempId', requestHandler(async (req) => {
    return bulkUploadService.getTempUploadReview(req.params.tempId, req.user);
}));

module.exports = router;


