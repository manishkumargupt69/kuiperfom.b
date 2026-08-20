const AppError = require("../errors/AppError");
const userService = require("../../modules/masterData/admin/user/user.service");

function buildAutoUserId(name) {
    const now = new Date();
    const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;
    const normalizedName = String(name || "").trim().toLowerCase().replace(/[^a-z0-9]/g, "");
    return `${normalizedName}${stamp}`;
}

async function shouldAutoCreateUser() {
    return false;
}


async function createLinkedUser({
    tx,
    entityType,
    linkField,
    entityId,
    name,
    email,
    mobile,
    clientId,
    companyId,
    createdBy,
    createdById,
    userId,
}) {
    const finalEmail = String(email || "").trim();
    if (!finalEmail) {
        throw AppError.badRequest("email is required when autoCreateUser process level is enabled");
    }

    const finalMobile = String(mobile || "").trim();
    if (!finalMobile) {
        throw AppError.badRequest("mobile is required when autoCreateUser process level is enabled");
    }

    const finalUserId = userId || buildAutoUserId(name);
    console.log("Generated userId for linked user:", finalUserId);

    const existingUser = await tx.MST_ADM_User.findFirst({
        where: {
            OR: [
                { email: finalEmail },
                { userId: finalUserId },
            ],
        },
        select: { id: true },
    });

    if (existingUser) {
        throw AppError.badRequest("A user with this email or userId already exists");
    }

    await userService.addUser({
        name,
        clientName: createdBy,
        userId: finalUserId,
        mobile: finalMobile,
        email: finalEmail,
        pwdHash: "1234",
        clientId,
        createdById,
        createdBy,
        createdAt: new Date(),
        companyId,
        userType: entityType,
        ...(linkField ? { [linkField]: entityId } : {}),
    }, tx);

    return finalUserId;
}

async function syncLinkedUser({
    tx,
    linkField,
    entityId,
    name,
    email,
    mobile,
    clientId,
    companyId,
    cityId,
    stateId,
    postalCodeId,
}) {
    if (!linkField || !entityId) return null;

    const existingUser = await tx.MST_ADM_User.findFirst({
        where: {
            [linkField]: entityId,
        },
        select: { id: true },
    });

    if (!existingUser) {
        return null;
    }

    const userData = {
        name,
        clientName: name,
        clientId,
    };

    if (email !== undefined) userData.email = email;
    if (mobile !== undefined) userData.mobile = mobile;
    if (companyId !== undefined) {
        userData.company = companyId
            ? { connect: { id: companyId } }
            : { disconnect: true };
    }
    if (cityId !== undefined) {
        userData.city = cityId
            ? { connect: { id: cityId } }
            : { disconnect: true };
    }
    if (stateId !== undefined) {
        userData.state = stateId
            ? { connect: { id: stateId } }
            : { disconnect: true };
    }
    if (postalCodeId !== undefined) {
        userData.postalCode = postalCodeId
            ? { connect: { id: postalCodeId } }
            : { disconnect: true };
    }

    await tx.MST_ADM_User.update({
        where: { id: existingUser.id },
        data: userData,
    });

    return existingUser.id;
}

module.exports = {
    buildAutoUserId,
    shouldAutoCreateUser,
    createLinkedUser,
    syncLinkedUser,
};
