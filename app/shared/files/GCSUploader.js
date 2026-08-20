const path = require('path');
const fs = require('fs');
const { Storage } = require('@google-cloud/storage');

const logger = require('../logging/winstonLogger')('[GCSUploader]');
const AppError = require('../errors/AppError');
const config = require('../config/config');

let storageInstance = null;
let bucketInstance = null;

function getBucket() {
    const bucketName = config.bucketName || process.env.GCS_BUCKET_NAME || process.env.BUCKET_NAME || 'fom-b';
    if (!bucketName) {
        throw AppError.internal('GCS bucket name is not configured. Please set GCS_BUCKET_NAME in your environment variables.');
    }

    if (!bucketInstance) {
        const keyFilePath = process.env.GCS_KEYFILE_PATH || path.join(process.cwd(), 'utils', 'innolabs-460709-750bbbd49cdd.json');
        const storageOptions = {};
        if (fs.existsSync(keyFilePath)) {
            storageOptions.keyFilename = keyFilePath;
        }

        storageInstance = new Storage(storageOptions);
        bucketInstance = storageInstance.bucket(bucketName);
    }

    return { bucket: bucketInstance, bucketName };
}

async function uploadToGCS(localFilePath, folder, options = {}) {
    const { bucket, bucketName } = getBucket();
    const deleteLocal = options.deleteLocal !== false;
    const fileName = path.basename(localFilePath);
    const env = process.env.NODE_ENV || 'development';
    const destination = `${env}/${folder}/${fileName}`;
    const file = bucket.file(destination);

    // Read into memory and delete from disk BEFORE uploading.
    // bucket.upload(filePath) uses fs.createReadStream internally; if the GCS
    // library retries on a transient network error it re-calls createReadStream,
    // which fails with ENOENT if the previous unlinkSync already removed the file.
    // Using file.save(buffer) avoids any local-path access during the upload.
    const fileBuffer = fs.readFileSync(localFilePath);
    if (deleteLocal) {
        fs.unlinkSync(localFilePath);
    }

    await file.save(fileBuffer, {
        gzip: true,
        metadata: {
            cacheControl: 'public, max-age=31536000',
        },
    });

    const [signedUrl] = await file.getSignedUrl({
        version: 'v4',
        action: 'read',
        expires: Date.now() + 25 * 60 * 1000,
    });

    logger.info(`Uploaded to gs://${bucketName}/${destination}`);

    const publicUrl = `https://storage.googleapis.com/${bucketName}/${destination}`;

    return {
        fileName,
        gcsPath: destination,
        signedUrl,
        publicUrl
    };
}

async function uploadMultipleToGCS(localFilePaths, folder) {
    if (!Array.isArray(localFilePaths)) {
        throw AppError.badRequest('localFilePaths must be an array of file paths');
    }

    return Promise.all(localFilePaths.map((filePath) => uploadToGCS(filePath, folder)));
}

async function generateSignedUrl(filePath, expiryMinutes = 15, options = {}) {
    const { bucket } = getBucket();
    const file = bucket.file(filePath);
    const [signedUrl] = await file.getSignedUrl({
        version: 'v4',
        action: 'read',
        expires: Date.now() + expiryMinutes * 60 * 1000,
        ...(options.responseDisposition ? { responseDisposition: options.responseDisposition } : {}),
    });
    return signedUrl;
}

async function deleteFromGCS(gcsFilePath) {
    try {
        const { bucket, bucketName } = getBucket();
        const file = bucket.file(gcsFilePath);
        const [exists] = await file.exists();
        if (!exists) {
            logger.warn(`GCS file not found: ${gcsFilePath}`);
            return { success: false, reason: 'NOT_FOUND' };
        }

        await file.delete();
        logger.info(`Deleted gs://${bucketName}/${gcsFilePath}`);

        return {
            success: true,
            gcsPath: gcsFilePath
        };
    } catch (error) {
        logger.error(`GCS delete failed for ${gcsFilePath}: ${error.message}`);
        return {
            success: false,
            reason: 'PERMISSION_DENIED',
            error: error.message
        };
    }
}

async function deleteMultipleFromGCS(gcsFilePaths) {
    if (!Array.isArray(gcsFilePaths)) {
        throw AppError.badRequest('gcsFilePaths must be an array');
    }

    return Promise.all(gcsFilePaths.map((filePath) => deleteFromGCS(filePath)));
}

module.exports = { uploadToGCS, generateSignedUrl, uploadMultipleToGCS, deleteFromGCS, deleteMultipleFromGCS };
