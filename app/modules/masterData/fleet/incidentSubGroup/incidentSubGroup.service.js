const prisma = require("../../../../shared/prisma/prisma");
const commonErrorHandler = require("../../../../shared/errors/commonErrorHandler");
const AppError = require("../../../../shared/errors/AppError");

const incidentSubGroupService = {};

incidentSubGroupService.addIncidentSubGroup = async (body) => {
    try {
        const createdSubGroup = await prisma.MST_FLT_Incident_Sub_Group.create({
            data: body,
            include: { incidentGroupMaster: true },
        });
        return {
            message: "Incident sub group added successfully",
            data: createdSubGroup,
        };
    } catch (err) {
        throw commonErrorHandler(err, "IncidentSubGroup", "addIncidentSubGroup");
    }
};

incidentSubGroupService.updateIncidentSubGroup = async (id, body) => {
    try {
        const existingSubGroup = await prisma.MST_FLT_Incident_Sub_Group.findUnique({
            where: { id },
        });

        if (!existingSubGroup || existingSubGroup.deleted) {
            throw AppError.notFound("Incident sub group not found");
        }

        delete body.requestedByRole;

        const updatedSubGroup = await prisma.MST_FLT_Incident_Sub_Group.update({
            where: { id },
            data: {
                ...body,
                updateAt: new Date(),
            },
            include: { incidentGroupMaster: true },
        });

        return {
            message: "Incident sub group updated successfully",
            data: updatedSubGroup,
        };
    } catch (err) {
        throw commonErrorHandler(err, "IncidentSubGroup", "updateIncidentSubGroup");
    }
};

module.exports = incidentSubGroupService;
