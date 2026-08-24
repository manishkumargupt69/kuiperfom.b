const prisma = require("../../../../shared/prisma/prisma");
const commonErrorHandler = require("../../../../shared/errors/commonErrorHandler");
const AppError = require("../../../../shared/errors/AppError");

const incidentTypeService = {};

incidentTypeService.addIncidentType = async (body) => {
    try {
        const createdType = await prisma.MST_FLT_Incident_Type.create({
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
        const existingType = await prisma.MST_FLT_Incident_Type.findUnique({
            where: { id },
        });

        if (!existingType || existingType.deleted) {
            throw AppError.notFound("Incident type not found");
        }

        delete body.requestedByRole;

        const updatedType = await prisma.MST_FLT_Incident_Type.update({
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
