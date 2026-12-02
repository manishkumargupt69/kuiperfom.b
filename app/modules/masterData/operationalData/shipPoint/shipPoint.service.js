const shipPointService = {};
const prisma = require("../../../../shared/prisma/prisma");
const commonErrorHandler = require("../../../../shared/errors/commonErrorHandler");
const commonUtil = require("../../../../shared/helpers/commonUtil");
const AppError = require('../../../../shared/errors/AppError');

shipPointService.addShipPoint = async (body) => {
    try{
        return await prisma.$transaction(async (tx) => {
            let shipPointData = await tx.MST_OPS_ShipPoint.findFirst({
                where: { name: body.name, clientId: body.clientId, companyId: body.companyId },
            });

            if (shipPointData) {
                throw AppError.badRequest("ShipPoint already exists");
            }

            body.code = await commonUtil.autoGenerateCode(
                "MST_OPS_ShipPoint",
                "SHIP",
                "code",
                body.clientId,
                body.companyId
            );

            body.nameCode = body.name + " (" + body.code + ")";


            // Create
            const created = await tx.MST_OPS_ShipPoint.create({ data: body });
            // Fetch with relations
            const result = await tx.MST_OPS_ShipPoint.findUnique({
                where: { id: created.id },
                include: {
                    city :{
                        include: {
                            clientWiseCity: {
                                include: {
                                    pickupBranch: true,
                                    deliveryBranch: true,
                                }
                            }
                        }
                    },
                    state: true,
                    postalCode: true,
                }
            });

            return {
                message: "ShipPoint added successfully",
                data: result,
            };
        });
    }catch(err){
        throw commonErrorHandler(err , 'ShipPoint' ,'addShipPoint');
    }

};

shipPointService.updateShipPoint = async (body , id) => {
    try {
        let cnsData = await prisma.MST_OPS_ShipPoint.findUnique({
            where: {id:id},
        });

        if (!cnsData) {
            throw AppError.notFound("ShipPoint not found");
        }

        if(body.clientId !== cnsData.clientId){
            throw AppError.forbidden("You are not authorized to update this Record. Please contact your admin.");
        }

        body.nameCode = body.name + " (" + cnsData.code + ")";

        // Update ConsignorConsignee
        await prisma.MST_OPS_ShipPoint.update({
            where: { id:id },
            data: body,
        });

        return await prisma.MST_OPS_ShipPoint.findUnique({
            where: { id:id },
            include: {
                city: {
                    include: {
                        clientWiseCity: {
                            include: {
                                pickupBranch: true,
                                deliveryBranch: true,
                            }
                        }
                    }
                },
                state: true,
                postalCode: true
            }
        });

    } catch (err) {
        throw commonErrorHandler(err , 'ShipPoint' ,'updateShipPoint');
    }
}

module.exports = shipPointService;

