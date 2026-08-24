const prisma = require("../../../../shared/prisma/prisma");
const commonErrorHandler = require("../../../../shared/errors/commonErrorHandler");
const AppError = require("../../../../shared/errors/AppError");

const itemIncidentSubGroupService = {};

itemIncidentSubGroupService.addItemIncidentSubGroup = async (body) => {
    try {
        const createdSubGroup = await prisma.MST_FLT_Item_Incident_Sub_Group.create({
            data: body,
            include: { itemIncidentGroupMaster: true },
        });
        return {
            message: "Item incident sub group added successfully",
            data: createdSubGroup,
        };
    } catch (err) {
        throw commonErrorHandler(err, "ItemIncidentSubGroup", "addItemIncidentSubGroup");
    }
};

itemIncidentSubGroupService.updateItemIncidentSubGroup = async (id, body) => {
    try {
        const existingSubGroup = await prisma.MST_FLT_Item_Incident_Sub_Group.findUnique({
            where: { id },
        });

        if (!existingSubGroup || existingSubGroup.deleted) {
            throw AppError.notFound("Item incident sub group not found");
        }

        delete body.requestedByRole;

        const updatedSubGroup = await prisma.MST_FLT_Item_Incident_Sub_Group.update({
            where: { id },
            data: {
                ...body,
                updateAt: new Date(),
            },
            include: { itemIncidentGroupMaster: true },
        });

        return {
            message: "Item incident sub group updated successfully",
            data: updatedSubGroup,
        };
    } catch (err) {
        throw commonErrorHandler(err, "ItemIncidentSubGroup", "updateItemIncidentSubGroup");
    }
};

module.exports = itemIncidentSubGroupService;
