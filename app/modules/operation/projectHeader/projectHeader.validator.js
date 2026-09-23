const AppError = require('../../../shared/errors/AppError');

function validateCreateProjectPayload(body = {}) {
    if (!body.projectName || typeof body.projectName !== 'string' || !body.projectName.trim()) {
        throw AppError.badRequest('projectName is required');
    }
    if (!body.companyId || typeof body.companyId !== 'string') {
        throw AppError.badRequest('companyId is required');
    }
    if (!body.cityId || typeof body.cityId !== 'string') {
        throw AppError.badRequest('cityId is required');
    }
}

function validateAddWorkItemPayload(body = {}) {
    let payload = body;
    if (typeof body.data === 'string') {
        try {
            payload = JSON.parse(body.data);
        } catch (e) {
            payload = body;
        }
    } else if (body.data && typeof body.data === 'object') {
        payload = body.data;
    }

    if (!payload.projectId) {
        throw AppError.badRequest('projectId is required');
    }
    if (!payload.workGroupId) {
        throw AppError.badRequest('workGroupId is required');
    }
    if (!payload.workSubGroupId) {
        throw AppError.badRequest('workSubGroupId is required');
    }
    if (!payload.workItemId) {
        throw AppError.badRequest('workItemId is required');
    }
}

module.exports = {
    validateCreateProjectPayload,
    validateAddWorkItemPayload,
};
