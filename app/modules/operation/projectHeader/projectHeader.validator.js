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
    if (!body.projectId || typeof body.projectId !== 'string') {
        throw AppError.badRequest('projectId is required');
    }
    if (!body.workGroupId || typeof body.workGroupId !== 'string') {
        throw AppError.badRequest('workGroupId is required');
    }
    if (!body.workSubGroupId || typeof body.workSubGroupId !== 'string') {
        throw AppError.badRequest('workSubGroupId is required');
    }
    if (!body.workItemId || typeof body.workItemId !== 'string') {
        throw AppError.badRequest('workItemId is required');
    }
}

module.exports = {
    validateCreateProjectPayload,
    validateAddWorkItemPayload,
};
