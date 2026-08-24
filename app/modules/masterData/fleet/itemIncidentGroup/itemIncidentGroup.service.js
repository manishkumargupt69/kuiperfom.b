const prisma = require("../../../../shared/prisma/prisma");
const commonErrorHandler = require("../../../../shared/errors/commonErrorHandler");
const AppError = require("../../../../shared/errors/AppError");

const itemIncidentGroupService = {};

itemIncidentGroupService.addItemIncidentGroup = async (body) => {
    try {
        const createdGroup = await prisma.MST_FLT_Item_Incident_Group.create({
            data: body,
        });
        return {
            message: "Item incident group added successfully",
            data: createdGroup,
        };
    } catch (err) {
        throw commonErrorHandler(err, "ItemIncidentGroup", "addItemIncidentGroup");
    }
};

itemIncidentGroupService.updateItemIncidentGroup = async (id, body) => {
    try {
        const existingGroup = await prisma.MST_FLT_Item_Incident_Group.findUnique({
            where: { id },
        });

        if (!existingGroup || existingGroup.deleted) {
            throw AppError.notFound("Item incident group not found");
        }

        delete body.requestedByRole;

        const updatedGroup = await prisma.MST_FLT_Item_Incident_Group.update({
            where: { id },
            data: {
                ...body,
                updateAt: new Date(),
            },
        });

        return {
            message: "Item incident group updated successfully",
            data: updatedGroup,
        };
    } catch (err) {
        throw commonErrorHandler(err, "ItemIncidentGroup", "updateItemIncidentGroup");
    }
};

module.exports = itemIncidentGroupService;
