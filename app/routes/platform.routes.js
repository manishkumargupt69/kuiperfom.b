const authController = require('../auth/auth.controller');
const translationController = require('../modules/masterData/admin/translation/translation.controller');
const fileUploadController = require('../modules/upload/fileUpload/fileUpload.controller');
const bulkUploadController = require('../modules/upload/bulkUpload/bulkUpload.controller');
const { authLimiter, uploadLimiter } = require('../shared/http/rateLimiter');

module.exports = (app) => {
    app.get('/', (req, res) => {
        res.send('Running on PostgresSQL');
    });

    app.use('/auth', authLimiter, authController);
    app.use('/translation', translationController);
    app.use('/fileupload', uploadLimiter, fileUploadController);
    app.use('/bulkUpload', uploadLimiter, bulkUploadController);
};


