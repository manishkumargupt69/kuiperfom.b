const path = require('path');
const fs = require('fs');

const logger = require('../logging/winstonLogger')('[LocalUploader]');
const AppError = require('../errors/AppError');

const baseUploadDir = path.join(process.cwd(), 'uploads');

function ensureDir(dirPath) {
    if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath, { recursive: true });
    }
}

async function uploadToGCS(localFilePath, folder = 'general', options = {}) {
    if (!localFilePath || !fs.existsSync(localFilePath)) {
        throw AppError.badRequest(`Source file does not exist: ${localFilePath}`);
    }

    const deleteLocal = options.deleteLocal !== false;
    const fileName = path.basename(localFilePath);
    const targetFolder = path.join(baseUploadDir, folder);
    ensureDir(targetFolder);

    const targetFilePath = path.join(targetFolder, fileName);
    
    // Copy file to local uploads directory
    if (path.resolve(localFilePath) !== path.resolve(targetFilePath)) {
        fs.copyFileSync(localFilePath, targetFilePath);
        if (deleteLocal) {
            try {
                fs.unlinkSync(localFilePath);
            } catch (err) {
                logger.warn(`Could not delete temp file ${localFilePath}: ${err.message}`);
            }
        }
    }

    const relativePath = `uploads/${folder}/${fileName}`.replace(/\\/g, '/');
    const url = `/${relativePath}`;

    logger.info(`Saved file locally to ${targetFilePath}`);

    return {
        fileName,
        gcsPath: relativePath,
        signedUrl: url,
        publicUrl: url
    };
}

async function uploadMultipleToGCS(localFilePaths, folder) {
    if (!Array.isArray(localFilePaths)) {
        throw AppError.badRequest('localFilePaths must be an array of file paths');
    }

    return Promise.all(localFilePaths.map((filePath) => uploadToGCS(filePath, folder)));
}

async function generateSignedUrl(filePath, expiryMinutes = 15, options = {}) {
    if (!filePath) return null;
    if (filePath.startsWith('http://') || filePath.startsWith('https://') || filePath.startsWith('/')) {
        return filePath;
    }
    return `/${filePath.replace(/\\/g, '/')}`;
}

async function deleteFromGCS(gcsFilePath) {
    try {
        if (!gcsFilePath) return { success: false, reason: 'EMPTY_PATH' };
        
        const fullPath = path.isAbsolute(gcsFilePath) 
            ? gcsFilePath 
            : path.join(process.cwd(), gcsFilePath);

        if (fs.existsSync(fullPath)) {
            fs.unlinkSync(fullPath);
            logger.info(`Deleted local file: ${fullPath}`);
            return { success: true, gcsPath: gcsFilePath };
        }

        logger.warn(`Local file not found for deletion: ${fullPath}`);
        return { success: false, reason: 'NOT_FOUND' };
    } catch (error) {
        logger.error(`Local delete failed for ${gcsFilePath}: ${error.message}`);
        return {
            success: false,
            reason: 'DELETE_ERROR',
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

module.exports = { 
    uploadToGCS, 
    generateSignedUrl, 
    uploadMultipleToGCS, 
    deleteFromGCS, 
    deleteMultipleFromGCS 
};
