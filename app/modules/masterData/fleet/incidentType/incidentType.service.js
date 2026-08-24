const prisma = require("../../../../shared/prisma/prisma");
const commonErrorHandler = require("../../../../shared/errors/commonErrorHandler");
const AppError = require("../../../../shared/errors/AppError");

function getIncidentTypeModel() {
    const model = prisma.mST_FLT_Incident_Type || prisma.MST_FLT_Incident_Type;
    if (!model) {
        throw AppError.internalServerError('Prisma model MST_FLT_Incident_Type is not initialized. Please run `npx prisma generate` on the server.');
    }
    return model;
}

const incidentTypeService = {};

incidentTypeService.addIncidentType = async (body) => {
    try {
        const createdType = await getIncidentTypeModel().create({
            data: body,
        });
        return {
            message: "Incident type added successfully",
            data: createdType,
        };
    } catch (err) {
        throw commonErrorHandler(err, "IncidentType", "addIncidentType");
    }
};

incidentTypeService.updateIncidentType = async (id, body) => {
    try {
        const existingType = await getIncidentTypeModel().findUnique({
            where: { id },
        });

        if (!existingType || existingType.deleted) {
            throw AppError.notFound("Incident type not found");
        }

        delete body.requestedByRole;

        const updatedType = await getIncidentTypeModel().update({
            where: { id },
            data: {
                ...body,
                updateAt: new Date(),
            },
        });

        return {
            message: "Incident type updated successfully",
            data: updatedType,
        };
    } catch (err) {
        throw commonErrorHandler(err, "IncidentType", "updateIncidentType");
    }
};

module.exports = incidentTypeService;
