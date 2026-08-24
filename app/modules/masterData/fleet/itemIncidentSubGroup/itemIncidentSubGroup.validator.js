const AppError = require("../../../../shared/errors/AppError");

function validateAddItemIncidentSubGroupPayload(body) {
    if (!body || typeof body !== "object") {
        throw AppError.badRequest("Invalid request body");
    }

    if (!body.itemIncidentGroupMasterId) {
        throw AppError.badRequest("itemIncidentGroupMasterId is required");
    }

    if (!body.itemIncidentSubGroupName && !body.itemIncidentSubGroupId) {
        throw AppError.badRequest("itemIncidentSubGroupName or itemIncidentSubGroupId is required");
    }
}

function validateUpdateItemIncidentSubGroupPayload(body) {
    if (!body || typeof body !== "object") {
        throw AppError.badRequest("Invalid request body");
    }
}

module.exports = {
    validateAddItemIncidentSubGroupPayload,
    validateUpdateItemIncidentSubGroupPayload,
};
