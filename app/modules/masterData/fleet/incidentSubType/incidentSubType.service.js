const prisma = require("../../../../shared/prisma/prisma");
const commonErrorHandler = require("../../../../shared/errors/commonErrorHandler");
const AppError = require("../../../../shared/errors/AppError");

const incidentSubTypeService = {};

incidentSubTypeService.addIncidentSubType = async (body) => {
    try {
        const createdSubType = await prisma.MST_FLT_Incident_Sub_Type.create({
            data: body,
            include: { incidentTypeMaster: true },
        });
        return {
            message: "Incident sub type added successfully",
            data: createdSubType,
        };
    } catch (err) {
        throw commonErrorHandler(err, "IncidentSubType", "addIncidentSubType");
    }
};

incidentSubTypeService.updateIncidentSubType = async (id, body) => {
    try {
        const existingSubType = await prisma.MST_FLT_Incident_Sub_Type.findUnique({
            where: { id },
        });

        if (!existingSubType || existingSubType.deleted) {
            throw AppError.notFound("Incident sub type not found");
        }

        delete body.requestedByRole;

        const updatedSubType = await prisma.MST_FLT_Incident_Sub_Type.update({
            where: { id },
            data: {
                ...body,
                updateAt: new Date(),
            },
            include: { incidentTypeMaster: true },
        });

        return {
            message: "Incident sub type updated successfully",
            data: updatedSubType,
        };
    } catch (err) {
        throw commonErrorHandler(err, "IncidentSubType", "updateIncidentSubType");
    }
};

module.exports = incidentSubTypeService;
