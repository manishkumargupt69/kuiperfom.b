const prisma = require('../../../shared/prisma/prisma');
const AppError = require('../../../shared/errors/AppError');

async function generateRequestNumber() {
    const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const prefix = `WR-${todayStr}-`;
    const count = await prisma.oPS_Work_Request.count({
        where: {
            requestNumber: {
                startsWith: prefix,
            },
        },
    });
    const nextSeq = String(count + 1).padStart(4, '0');
    return `${prefix}${nextSeq}`;
}

async function createWorkRequest(payload) {
    const {
        workGroupId,
        workSubGroupId,
        workItemId,
        targetCompletionDate,
        assignedToUserId,
        createdById,
        remarks,
        companyId,
        clientId,
    } = payload;

    const requestNumber = await generateRequestNumber();

    const request = await prisma.oPS_Work_Request.create({
        data: {
            requestNumber,
            workGroupId: workGroupId || null,
            workSubGroupId: workSubGroupId || null,
            workItemId: workItemId || null,
            targetCompletionDate: targetCompletionDate ? new Date(targetCompletionDate) : null,
            assignedToUserId: assignedToUserId || null,
            createdById: createdById || null,
            status: 'PENDING',
            progressPercent: 0.0,
            remarks: remarks || null,
            companyId: companyId || null,
            clientId: clientId ? parseInt(clientId, 10) : null,
            history: {
                create: {
                    status: 'PENDING',
                    progressPercent: 0.0,
                    remarks: remarks || 'Work request created',
                    actionById: createdById || null,
                },
            },
        },
        include: {
            history: true,
        },
    });

    return request;
}

async function updateWorkRequestStatus(id, payload) {
    const { status, progressPercent, remarks, mediaUrls, actionById } = payload;

    const existing = await prisma.oPS_Work_Request.findUnique({
        where: { id },
    });

    if (!existing) {
        throw AppError.notFound('Work Request not found');
    }

    const updateData = {};
    if (status) updateData.status = status;
    if (progressPercent !== undefined) updateData.progressPercent = parseFloat(progressPercent);
    if (remarks) updateData.remarks = remarks;

    const updated = await prisma.oPS_Work_Request.update({
        where: { id },
        data: {
            ...updateData,
            history: {
                create: {
                    status: status || existing.status,
                    progressPercent: progressPercent !== undefined ? parseFloat(progressPercent) : existing.progressPercent,
                    remarks: remarks || null,
                    mediaUrls: mediaUrls || null,
                    actionById: actionById || null,
                },
            },
        },
        include: {
            history: {
                orderBy: { actionAt: 'desc' },
            },
        },
    });

    return updated;
}

async function getWorkRequests(query) {
    const { assignedToUserId, createdById, status, workGroupId, search } = query;
    const where = {};

    if (assignedToUserId) where.assignedToUserId = assignedToUserId;
    if (createdById) where.createdById = createdById;
    if (status) where.status = status;
    if (workGroupId) where.workGroupId = workGroupId;

    if (search) {
        where.OR = [
            { requestNumber: { contains: search, mode: 'insensitive' } },
            { remarks: { contains: search, mode: 'insensitive' } },
        ];
    }

    return prisma.oPS_Work_Request.findMany({
        where,
        include: {
            workGroup: true,
            workSubGroup: true,
            workItem: true,
            assignedToUser: {
                select: { id: true, name: true, email: true, mobile: true },
            },
            createdBy: {
                select: { id: true, name: true, email: true },
            },
        },
        orderBy: { createdAt: 'desc' },
    });
}

async function getWorkRequestById(id) {
    const request = await prisma.oPS_Work_Request.findUnique({
        where: { id },
        include: {
            workGroup: true,
            workSubGroup: true,
            workItem: true,
            assignedToUser: {
                select: { id: true, name: true, email: true, mobile: true },
            },
            history: {
                include: {
                    actionBy: { select: { id: true, name: true } },
                },
                orderBy: { actionAt: 'desc' },
            },
        },
    });

    if (!request) {
        throw AppError.notFound('Work Request not found');
    }

    return request;
}

module.exports = {
    createWorkRequest,
    updateWorkRequestStatus,
    getWorkRequests,
    getWorkRequestById,
};
