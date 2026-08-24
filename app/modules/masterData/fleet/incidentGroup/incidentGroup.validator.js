const AppError = require("../../../../shared/errors/AppError");

function validateAddIncidentGroupPayload(body) {
    if (!body || typeof body !== "object") {
        throw AppError.badRequest("Invalid request body");
    }

    if (!body.incidentGroupName && !body.incidentGroupId) {
        throw AppError.badRequest("incidentGroupName or incidentGroupId is required");
    }
}

function validateUpdateIncidentGroupPayload(body) {
    if (!body || typeof body !== "object") {
        throw AppError.badRequest("Invalid request body");
    }
}

module.exports = {
    validateAddIncidentGroupPayload,
    validateUpdateIncidentGroupPayload,
};
