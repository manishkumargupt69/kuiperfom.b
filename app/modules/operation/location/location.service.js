const prisma = require('../../../shared/prisma/prisma');
const AppError = require('../../../shared/errors/AppError');

async function recordLocationPing(payload) {
    const { userId, latitude, longitude, speed, batteryLevel, address, companyId, clientId } = payload;
    if (!userId || latitude === undefined || longitude === undefined) {
        throw AppError.badRequest('userId, latitude, and longitude are required');
    }

    return prisma.oPS_User_Location_Tracker.create({
        data: {
            userId,
            latitude: parseFloat(latitude),
            longitude: parseFloat(longitude),
            speed: speed ? parseFloat(speed) : null,
            batteryLevel: batteryLevel ? parseFloat(batteryLevel) : null,
            address: address || null,
            recordedAt: new Date(),
            companyId: companyId || null,
            clientId: clientId ? parseInt(clientId, 10) : null,
        },
    });
}

async function getLocationHistory(query) {
    const { userId, startDate, endDate } = query;
    if (!userId) {
        throw AppError.badRequest('userId is required');
    }

    const where = { userId };
    if (startDate || endDate) {
        where.recordedAt = {};
        if (startDate) where.recordedAt.gte = new Date(startDate);
        if (endDate) where.recordedAt.lte = new Date(endDate);
    }

    return prisma.oPS_User_Location_Tracker.findMany({
        where,
        orderBy: { recordedAt: 'asc' },
    });
}

module.exports = {
    recordLocationPing,
    getLocationHistory,
};
