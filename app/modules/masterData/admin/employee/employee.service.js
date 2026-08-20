const prisma = require("../../../../shared/prisma/prisma");
const commonUtil = require("../../../../shared/helpers/commonUtil");
const commonErrorHandler = require("../../../../shared/errors/commonErrorHandler");
const AppError = require("../../../../shared/errors/AppError");
const { shouldAutoCreateUser, createLinkedUser, syncLinkedUser } = require("../../../../shared/helpers/autoUserHelper");
const { validateEmployeePayload } = require("./employeeValidator");

const employeeService = {};

async function shouldAutoCreateEmployeeUser(clientId, companyId) {
    return shouldAutoCreateUser({
        clientId,
        companyId,
        moduleName: "Master Data",
        subModuleName: "Admin",
        componentName: "Employee Master",
    });
}

async function validateBaseLocation(baseLocationId, { clientId, companyId }, tx) {
    if (baseLocationId === undefined) return undefined;
    if (baseLocationId === null || String(baseLocationId).trim() === "") return null;

    const branch = await tx.MST_ADM_Branch.findFirst({
        where: {
            id: baseLocationId,
            clientId,
            companyId,
        },
        select: { id: true },
    });

    if (!branch) {
        throw AppError.badRequest("Invalid baseLocationId");
    }

    return baseLocationId;
}

employeeService.addEmployee = async (body) => {
    try {
        if (body.autoCodeGenerated === false) {
            if (!body.employeeCode || !String(body.employeeCode).trim()) {
                throw AppError.badRequest("employeeCode is required when autoCodeGenerated is false");
            }
            body.employeeCode = String(body.employeeCode).trim();
        } else {
            body.employeeCode = await commonUtil.autoGenerateCode(
                "MST_ADM_Employee",
                "EMP",
                "employeeCode",
                body.clientId,
                body.companyId
            ); console.log("Generated employee code:", body.employeeCode);
        }

        body.nameCode = `${body.fullName} (${body.employeeCode})`;
        const autoCreateUser = await shouldAutoCreateEmployeeUser(body.clientId, body.companyId);

        return await prisma.$transaction(async (tx) => {
            await validateEmployeePayload(body, { mode: "throw" });

            body.baseLocationId = await validateBaseLocation(body.baseLocationId, body, tx);

            const createdEmployee = await tx.MST_ADM_Employee.create({
                data: body,
            });

            if (autoCreateUser) {
                await createLinkedUser({
                    tx,
                    entityType: "EMPLOYEE",
                    linkField: "employeeId",
                    entityId: createdEmployee.id,
                    name: createdEmployee.fullName,
                    email: createdEmployee.email,
                    mobile: createdEmployee.phoneNumber,
                    clientId: createdEmployee.clientId,
                    companyId: createdEmployee.companyId,
                    createdBy: createdEmployee.createdBy,
                    createdById: createdEmployee.createdById,
                });
            }

            return createdEmployee;
        });
    } catch (err) {
        throw commonErrorHandler(err, "Employee", "addEmployee");
    }
};

employeeService.updateEmployee = async (body, id) => {
    try {
        return await prisma.$transaction(async (tx) => {
            const existingEmployee = await tx.MST_ADM_Employee.findUnique({
                where: { id },
            });

            if (!existingEmployee) {
                throw AppError.notFound("Employee not found");
            }

            const updateData = {
                ...body,
                nameCode: `${body.fullName || existingEmployee.fullName} (${existingEmployee.employeeCode})`,
                updateAt: new Date(),
                updateBy: body.updateBy || body.createdBy || "System",
            };

            if (Object.prototype.hasOwnProperty.call(body, "baseLocationId")) {
                updateData.baseLocationId = await validateBaseLocation(
                    body.baseLocationId,
                    {
                        clientId: body.clientId || existingEmployee.clientId,
                        companyId: body.companyId || existingEmployee.companyId,
                    },
                    tx
                );
            }

            delete updateData.employeeCode;
            delete updateData.autoCodeGenerated;

            await validateEmployeePayload(
                { ...updateData, employeeCode: existingEmployee.employeeCode },
                { excludeId: id, mode: 'throw' }
            );
            const updatedEmployee = await tx.MST_ADM_Employee.update({
                where: { id },
                data: updateData,
            });

            await syncLinkedUser({
                tx,
                linkField: "employeeId",
                entityId: updatedEmployee.id,
                name: updatedEmployee.fullName,
                email: updatedEmployee.email,
                mobile: updatedEmployee.phoneNumber,
                clientId: updatedEmployee.clientId,
                companyId: updatedEmployee.companyId,
            });

            return updatedEmployee;
        });
    } catch (err) {
        throw commonErrorHandler(err, "Employee", "updateEmployee");
    }
};

employeeService.deleteEmployee = async ({ id, clientId, companyId, deletedBy, deletedById, isSuperAdmin = false }) => {
    try {
        return await prisma.$transaction(async (tx) => {
            const existingEmployee = await tx.MST_ADM_Employee.findFirst({
                where: {
                    id,
                    ...(isSuperAdmin ? {} : { clientId, companyId }),
                },
                select: {
                    id: true,
                    isActive: true,
                    clientId: true,
                    companyId: true,
                },
            });

            if (!existingEmployee) {
                throw AppError.notFound("Employee not found");
            }

            if (existingEmployee.isActive === false) {
                return {
                    message: "Employee already inactive",
                    data: { id: existingEmployee.id, isActive: false },
                };
            }

            const updatedEmployee = await tx.MST_ADM_Employee.update({
                where: { id },
                data: {
                    isActive: false,
                    updateAt: new Date(),
                    updateBy: deletedBy || "System",
                },
            });

            await tx.MST_ADM_User.updateMany({
                where: {
                    employeeId: id,
                    ...(isSuperAdmin ? {} : { clientId: existingEmployee.clientId, companyId: existingEmployee.companyId }),
                },
                data: {
                    isActive: false,
                    updateAt: new Date(),
                    updateBy: deletedBy || "System",
                },
            });

            return {
                message: "Employee deleted successfully",
                data: {
                    id: updatedEmployee.id,
                    isActive: updatedEmployee.isActive,
                },
            };
        });
    } catch (err) {
        throw commonErrorHandler(err, "Employee", "deleteEmployee");
    }
};

module.exports = employeeService;
