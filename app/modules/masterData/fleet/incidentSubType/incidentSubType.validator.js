const AppError = require("../../../../shared/errors/AppError");

function validateAddIncidentSubTypePayload(body) {
    if (!body || typeof body !== "object") {
        throw AppError.badRequest("Invalid request body");
    }

    if (!body.incidentTypeMasterId) {
        throw AppError.badRequest("incidentTypeMasterId is required");
    }

    if (!body.incidentSubTypeName && !body.incidentSubTypeId) {
        throw AppError.badRequest("incidentSubTypeName or incidentSubTypeId is required");
    }
}

function validateUpdateIncidentSubTypePayload(body) {
    if (!body || typeof body !== "object") {
        throw AppError.badRequest("Invalid request body");
    }
}

module.exports = {
    validateAddIncidentSubTypePayload,
    validateUpdateIncidentSubTypePayload,
};
