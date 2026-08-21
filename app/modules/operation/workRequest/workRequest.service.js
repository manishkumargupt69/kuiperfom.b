const prisma = require('../../../shared/prisma/prisma');
const AppError = require('../../../shared/errors/AppError');

/**
 * Generate sequential Work Request Number (e.g. WR-20260821-0001)
 */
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

/**
 * 3.6 Create Work Request
 * Default status: PENDING, Progress: 0%
 */
async function createWorkRequest(payload) {
    const {
        workGroupId,
        workSubGroupId,
        workItemId,
        targetCompletionDate,
        assignedToUserId,
        createdById,
        remarks,
        mediaUrls,
        voiceNoteUrl,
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
            mediaUrls: mediaUrls || null,
            voiceNoteUrl: voiceNoteUrl || null,
            companyId: companyId || null,
            clientId: clientId ? parseInt(clientId, 10) : null,
            history: {
                create: {
                    status: 'PENDING',
                    progressPercent: 0.0,
                    remarks: remarks || 'Work request created',
                    mediaUrls: mediaUrls || null,
                    voiceNoteUrl: voiceNoteUrl || null,
                    actionById: createdById || null,
                },
            },
        },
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
            history: {
                include: {
                    actionBy: { select: { id: true, name: true } },
                },
                orderBy: { actionAt: 'desc' },
            },
        },
    });

    return request;
}

/**
 * Edit Work Request
 */
async function updateWorkRequest(id, payload) {
    const existing = await prisma.oPS_Work_Request.findUnique({ where: { id } });
    if (!existing) {
        throw AppError.notFound('Work Request not found');
    }

    const {
        workGroupId,
        workSubGroupId,
        workItemId,
        targetCompletionDate,
        assignedToUserId,
        remarks,
        mediaUrls,
        voiceNoteUrl,
        actionById,
    } = payload;

    const updateData = {};
    if (workGroupId !== undefined) updateData.workGroupId = workGroupId;
    if (workSubGroupId !== undefined) updateData.workSubGroupId = workSubGroupId;
    if (workItemId !== undefined) updateData.workItemId = workItemId;
    if (targetCompletionDate !== undefined) {
        updateData.targetCompletionDate = targetCompletionDate ? new Date(targetCompletionDate) : null;
    }
    if (assignedToUserId !== undefined) updateData.assignedToUserId = assignedToUserId;
    if (remarks !== undefined) updateData.remarks = remarks;
    if (mediaUrls !== undefined) updateData.mediaUrls = mediaUrls;
    if (voiceNoteUrl !== undefined) updateData.voiceNoteUrl = voiceNoteUrl;

    const updated = await prisma.oPS_Work_Request.update({
        where: { id },
        data: {
            ...updateData,
            history: {
                create: {
                    status: existing.status,
                    progressPercent: existing.progressPercent,
                    remarks: remarks || 'Work request updated',
                    mediaUrls: mediaUrls || existing.mediaUrls,
                    voiceNoteUrl: voiceNoteUrl || existing.voiceNoteUrl,
                    actionById: actionById || null,
                },
            },
        },
        include: {
            workGroup: true,
            workSubGroup: true,
            workItem: true,
            assignedToUser: { select: { id: true, name: true, email: true } },
            history: {
                include: { actionBy: { select: { id: true, name: true } } },
                orderBy: { actionAt: 'desc' },
            },
        },
    });

    return updated;
}

/**
 * 4.2 Work Assigned Actions: Update Status & Progress
 * Supports Actions: STARTED, COMPLETED, HOLD, PENDING
 * Enters Completion %, Remarks, Photo/Video (mediaUrls), Voice Note (voiceNoteUrl)
 */
async function updateWorkRequestStatus(id, payload) {
    const { status, progressPercent, remarks, mediaUrls, voiceNoteUrl, actionById } = payload;

    const existing = await prisma.oPS_Work_Request.findUnique({
        where: { id },
    });

    if (!existing) {
        throw AppError.notFound('Work Request not found');
    }

    const nextStatus = status || existing.status;
    let nextProgress = progressPercent !== undefined ? parseFloat(progressPercent) : existing.progressPercent;
    if (nextStatus === 'COMPLETED' && progressPercent === undefined) {
        nextProgress = 100.0;
    }

    const updated = await prisma.oPS_Work_Request.update({
        where: { id },
        data: {
            status: nextStatus,
            progressPercent: nextProgress,
            ...(remarks !== undefined ? { remarks } : {}),
            ...(mediaUrls !== undefined ? { mediaUrls } : {}),
            ...(voiceNoteUrl !== undefined ? { voiceNoteUrl } : {}),
            history: {
                create: {
                    status: nextStatus,
                    progressPercent: nextProgress,
                    remarks: remarks || `Status updated to ${nextStatus}`,
                    mediaUrls: mediaUrls || null,
                    voiceNoteUrl: voiceNoteUrl || null,
                    actionById: actionById || null,
                },
            },
        },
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

    return updated;
}

/**
 * 4.2 Search & Filter Work Assigned / Work Requests
 * Support filter by assignedToUserId, createdById, status, workGroupId, search, pagination, sorting
 */
async function getWorkRequests(query = {}) {
    const {
        assignedToUserId,
        createdById,
        status,
        workGroupId,
        workSubGroupId,
        workItemId,
        search,
        page = 1,
        limit = 50,
        sortBy = 'createdAt',
        sortOrder = 'desc',
    } = query;

    const where = {};

    if (assignedToUserId) where.assignedToUserId = assignedToUserId;
    if (createdById) where.createdById = createdById;
    if (status) where.status = status;
    if (workGroupId) where.workGroupId = workGroupId;
    if (workSubGroupId) where.workSubGroupId = workSubGroupId;
    if (workItemId) where.workItemId = workItemId;

    if (search) {
        where.OR = [
            { requestNumber: { contains: search, mode: 'insensitive' } },
            { remarks: { contains: search, mode: 'insensitive' } },
            { workGroup: { groupName: { contains: search, mode: 'insensitive' } } },
            { workSubGroup: { subGroupName: { contains: search, mode: 'insensitive' } } },
        ];
    }

    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 50;
    const skip = (pageNum - 1) * limitNum;

    const [total, items] = await Promise.all([
        prisma.oPS_Work_Request.count({ where }),
        prisma.oPS_Work_Request.findMany({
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
            skip,
            take: limitNum,
            orderBy: { [sortBy]: sortOrder.toLowerCase() === 'asc' ? 'asc' : 'desc' },
        }),
    ]);

    return {
        items,
        meta: {
            total,
            page: pageNum,
            limit: limitNum,
            totalPages: Math.ceil(total / limitNum),
        },
    };
}

/**
 * Get Work Request Details with History
 */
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
            createdBy: {
                select: { id: true, name: true, email: true },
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

/**
 * View History Timeline for Work Request
 */
async function getWorkRequestHistory(id) {
    const existing = await prisma.oPS_Work_Request.findUnique({ where: { id }, select: { id: true } });
    if (!existing) {
        throw AppError.notFound('Work Request not found');
    }

    return prisma.oPS_Work_Request_History.findMany({
        where: { workRequestId: id },
        include: {
            actionBy: { select: { id: true, name: true, email: true } },
        },
        orderBy: { actionAt: 'desc' },
    });
}

module.exports = {
    createWorkRequest,
    updateWorkRequest,
    updateWorkRequestStatus,
    getWorkRequests,
    getWorkRequestById,
    getWorkRequestHistory,
};
