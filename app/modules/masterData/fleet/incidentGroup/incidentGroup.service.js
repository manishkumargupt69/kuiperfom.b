const prisma = require("../../../../shared/prisma/prisma");
const commonErrorHandler = require("../../../../shared/errors/commonErrorHandler");
const AppError = require("../../../../shared/errors/AppError");

const incidentGroupService = {};

incidentGroupService.addIncidentGroup = async (body) => {
    try {
        const createdGroup = await prisma.MST_FLT_Incident_Group.create({
            data: body,
        });
        return {
            message: "Incident group added successfully",
            data: createdGroup,
        };
    } catch (err) {
        throw commonErrorHandler(err, "IncidentGroup", "addIncidentGroup");
    }
};

incidentGroupService.updateIncidentGroup = async (id, body) => {
    try {
        const existingGroup = await prisma.MST_FLT_Incident_Group.findUnique({
            where: { id },
        });

        if (!existingGroup || existingGroup.deleted) {
            throw AppError.notFound("Incident group not found");
        }

        delete body.requestedByRole;

        const updatedGroup = await prisma.MST_FLT_Incident_Group.update({
            where: { id },
            data: {
                ...body,
                updateAt: new Date(),
            },
        });

        return {
            message: "Incident group updated successfully",
            data: updatedGroup,
        };
    } catch (err) {
        throw commonErrorHandler(err, "IncidentGroup", "updateIncidentGroup");
    }
};

module.exports = incidentGroupService;
