const AppError = require("../../../../shared/errors/AppError");

function validateAddIncidentSubGroupPayload(body) {
    if (!body || typeof body !== "object") {
        throw AppError.badRequest("Invalid request body");
    }

    if (!body.incidentGroupMasterId) {
        throw AppError.badRequest("incidentGroupMasterId is required");
    }

    if (!body.incidentSubGroupName && !body.incidentSubGroupId) {
        throw AppError.badRequest("incidentSubGroupName or incidentSubGroupId is required");
    }
}

function validateUpdateIncidentSubGroupPayload(body) {
    if (!body || typeof body !== "object") {
        throw AppError.badRequest("Invalid request body");
    }
}

module.exports = {
    validateAddIncidentSubGroupPayload,
    validateUpdateIncidentSubGroupPayload,
};
