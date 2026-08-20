const prisma = require('../../../shared/prisma/prisma');
const AppError = require('../../../shared/errors/AppError');

async function checkIn(payload) {
    const { userId, latitude, longitude, address, photoUrl, companyId, clientId } = payload;
    if (!userId) {
        throw AppError.badRequest('userId is required');
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const existing = await prisma.oPS_User_Attendance.findFirst({
        where: {
            userId,
            attendanceDate: {
                gte: today,
            },
        },
    });

    if (existing) {
        throw AppError.badRequest('User has already checked in for today');
    }

    const record = await prisma.oPS_User_Attendance.create({
        data: {
            userId,
            attendanceDate: new Date(),
            checkInTime: new Date(),
            checkInLatitude: latitude ? parseFloat(latitude) : null,
            checkInLongitude: longitude ? parseFloat(longitude) : null,
            checkInAddress: address || null,
            checkInPhotoUrl: photoUrl || null,
            status: 'PRESENT',
            companyId: companyId || null,
            clientId: clientId ? parseInt(clientId, 10) : null,
        },
    });

    return record;
}

async function checkOut(payload) {
    const { userId, latitude, longitude, address, photoUrl } = payload;
    if (!userId) {
        throw AppError.badRequest('userId is required');
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const existing = await prisma.oPS_User_Attendance.findFirst({
        where: {
            userId,
            attendanceDate: {
                gte: today,
            },
        },
    });

    if (!existing) {
        throw AppError.notFound('No active check-in record found for today');
    }

    const record = await prisma.oPS_User_Attendance.update({
        where: { id: existing.id },
        data: {
            checkOutTime: new Date(),
            checkOutLatitude: latitude ? parseFloat(latitude) : null,
            checkOutLongitude: longitude ? parseFloat(longitude) : null,
            checkOutAddress: address || null,
            checkOutPhotoUrl: photoUrl || null,
            updatedAt: new Date(),
        },
    });

    return record;
}

async function getAttendance(query) {
    const { userId, startDate, endDate, companyId } = query;
    const where = {};

    if (userId) where.userId = userId;
    if (companyId) where.companyId = companyId;
    if (startDate || endDate) {
        where.attendanceDate = {};
        if (startDate) where.attendanceDate.gte = new Date(startDate);
        if (endDate) where.attendanceDate.lte = new Date(endDate);
    }

    return prisma.oPS_User_Attendance.findMany({
        where,
        include: {
            user: {
                select: {
                    id: true,
                    name: true,
                    email: true,
                    mobile: true,
                },
            },
        },
        orderBy: { attendanceDate: 'desc' },
    });
}

module.exports = {
    checkIn,
    checkOut,
    getAttendance,
};
