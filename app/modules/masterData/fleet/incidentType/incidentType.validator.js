const AppError = require("../../../../shared/errors/AppError");

function validateAddIncidentTypePayload(body) {
    if (!body || typeof body !== "object") {
        throw AppError.badRequest("Invalid request body");
    }

    if (!body.incidentTypeName && !body.incidentTypeId) {
        throw AppError.badRequest("incidentTypeName or incidentTypeId is required");
    }
}

function validateUpdateIncidentTypePayload(body) {
    if (!body || typeof body !== "object") {
        throw AppError.badRequest("Invalid request body");
    }
}

module.exports = {
    validateAddIncidentTypePayload,
    validateUpdateIncidentTypePayload,
};
