const AppError = require("../../../../shared/errors/AppError");

function validateAddItemIncidentGroupPayload(body) {
    if (!body || typeof body !== "object") {
        throw AppError.badRequest("Invalid request body");
    }

    if (!body.itemIncidentGroupName && !body.itemIncidentGroupId) {
        throw AppError.badRequest("itemIncidentGroupName or itemIncidentGroupId is required");
    }
}

function validateUpdateItemIncidentGroupPayload(body) {
    if (!body || typeof body !== "object") {
        throw AppError.badRequest("Invalid request body");
    }
}

module.exports = {
    validateAddItemIncidentGroupPayload,
    validateUpdateItemIncidentGroupPayload,
};
