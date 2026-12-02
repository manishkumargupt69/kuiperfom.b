const prisma = require('../../../shared/prisma/prisma');
const AppError = require('../../../shared/errors/AppError');

/**
 * Safely parse clientId into integer or integer array filter
 */
function parseClientId(val) {
    if (val === undefined || val === null || val === '') return undefined;
    if (Array.isArray(val)) {
        const parsedArr = val.map(v => parseInt(v, 10)).filter(v => !isNaN(v));
        if (parsedArr.length === 0) return undefined;
        return parsedArr.length === 1 ? parsedArr[0] : { in: parsedArr };
    }
    if (typeof val === 'object') return undefined;
    const parsed = parseInt(val, 10);
    return !isNaN(parsed) ? parsed : undefined;
}

/**
 * Generate sequential Request Number for Work Item / Work Request (e.g. WR-20260906-0001)
 */
async function generateRequestNumber() {
    if (!prisma.oPS_WorkItem_Against_Project) {
        throw AppError.internal("Prisma model 'oPS_WorkItem_Against_Project' is not initialized. Please run 'npx prisma generate' and restart server.");
    }
    const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const prefix = `WR-${todayStr}-`;
    const lastItem = await prisma.oPS_WorkItem_Against_Project.findFirst({
        where: { requestNumber: { startsWith: prefix } },
        orderBy: { requestNumber: 'desc' },
        select: { requestNumber: true },
    });

    let lastSeq = 0;
    if (lastItem && lastItem.requestNumber) {
        const parts = lastItem.requestNumber.split('-');
        const parsed = parseInt(parts[parts.length - 1], 10);
        if (!isNaN(parsed)) lastSeq = parsed;
    }

    const nextSeq = String(lastSeq + 1).padStart(4, '0');
    return `${prefix}${nextSeq}`;
}

/**
 * Helper to parse assigned users from payload (supports assignedUsers array of objects, assignedUserIds array, or assignedToUserId string)
 */
function parseAssignedUsers(payload = {}) {
    let rawList = [];
    if (Array.isArray(payload.assignedUsers)) {
        rawList = payload.assignedUsers;
    } else if (Array.isArray(payload.assignedUserIds)) {
        rawList = payload.assignedUserIds;
    }

    const usersMap = new Map();

    for (const item of rawList) {
        if (!item) continue;
        let userId = null;
        let role = payload.role || 'TECHNICIAN';
        let status = 'ASSIGNED';
        let remarks = payload.remarks || null;

        if (typeof item === 'string') {
            userId = item.trim();
        } else if (typeof item === 'object') {
            userId = item.assignedToUserId || item.id || item.userId;
            if (item.role) role = item.role;
            if (item.status) status = item.status;
            if (item.remarks !== undefined) remarks = item.remarks;
        }

        if (userId && typeof userId === 'string' && !usersMap.has(userId)) {
            usersMap.set(userId, {
                assignedToUserId: userId,
                role,
                status,
                remarks,
            });
        }
    }

    return Array.from(usersMap.values());
}

/**
 * Format raw mediaUrls/voiceNoteUrl into structured documents array
 */
function formatDocuments(mediaUrls = [], voiceNoteUrl = null) {
    const rawUrls = [];
    if (Array.isArray(mediaUrls)) {
        rawUrls.push(...mediaUrls.filter(Boolean));
    } else if (typeof mediaUrls === 'string' && mediaUrls.trim()) {
        rawUrls.push(mediaUrls.trim());
    }

    if (voiceNoteUrl && typeof voiceNoteUrl === 'string' && voiceNoteUrl.trim()) {
        const cleanVoice = voiceNoteUrl.trim();
        if (!rawUrls.includes(cleanVoice)) {
            rawUrls.push(cleanVoice);
        }
    }

    return rawUrls.map((urlStr, index) => {
        const cleanUrl = String(urlStr).trim();
        const fileName = cleanUrl.split('/').pop().split('?')[0] || `document_${index + 1}`;

        let type = 'application/octet-stream';
        const ext = fileName.split('.').pop()?.toLowerCase();
        if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'].includes(ext)) {
            type = `image/${ext === 'jpg' ? 'jpeg' : ext}`;
        } else if (['mp4', 'mov', 'avi', 'mkv', '3gp', 'flv', 'wmv', 'm4v', 'mpg', 'mpeg'].includes(ext)) {
            type = `video/${ext === 'mov' ? 'quicktime' : (ext === '3gp' ? '3gpp' : ext)}`;
        } else if (['mp3', 'wav', 'm4a', 'aac', 'ogg', 'webm'].includes(ext)) {
            type = `audio/${ext}`;
        } else if (ext === 'pdf') {
            type = 'application/pdf';
        } else if (['xlsx', 'xls'].includes(ext)) {
            type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
        } else if (['doc', 'docx'].includes(ext)) {
            type = 'application/msword';
        }

        return {
            id: String(index + 1),
            name: fileName,
            attachmentUrl: cleanUrl,
            signedUrl: cleanUrl,
            type,
        };
    });
}

/**
 * Extract only media URLs that were uploaded specifically during audit.
 * Removes any action mediaUrls that were previously fallback-copied into auditMediaUrls.
 */
function getOnlyAuditMediaUrls(auditMediaUrls, actionMediaUrls) {
    if (!Array.isArray(auditMediaUrls)) return [];
    if (!Array.isArray(actionMediaUrls) || actionMediaUrls.length === 0) return auditMediaUrls.filter(Boolean);
    const actionSet = new Set(actionMediaUrls.filter(Boolean));
    return auditMediaUrls.filter(url => Boolean(url) && !actionSet.has(url));
}


/**
 * Format Work Item / Work Request record into clean detailed response
 */
function formatWorkRequest(item) {
    if (!item) return null;
    const wgName = item.workGroup?.itemWorkGroupName || item.workGroup?.itemWorkGroup?.codeValue || item.workGroup?.name || null;
    const wsgName = item.workSubGroup?.itemWorkSubGroupName || item.workSubGroup?.itemWorkSubGroup?.codeValue || item.workSubGroup?.name || null;
    const wiName = item.workItem?.itemName || item.workItem?.nameCode || item.workItem?.name || null;

    const assignedUsers = (item.assignedUsers || []).map(au => ({
        id: au.id,
        workItemAgainstProjectId: au.workItemAgainstProjectId,
        assignedToUserId: au.assignedToUserId,
        assignedToUser: au.assignedToUser ? {
            id: au.assignedToUser.id,
            name: au.assignedToUser.name,
            code: au.assignedToUser.code,
            nameCode: au.assignedToUser.nameCode || `${au.assignedToUser.name} (${au.assignedToUser.code})`,
            email: au.assignedToUser.email,
            mobile: au.assignedToUser.mobile,
        } : null,
        role: au.role,
        status: au.status,
        remarks: au.remarks,
        assignedAt: au.assignedAt,
        updatedAt: au.updatedAt,
    }));

    const history = (item.history || []).map(h => ({
        id: h.id,
        workItemAgainstProjectId: h.workItemAgainstProjectId,
        actionType: h.actionType,
        status: h.status,
        progressPercent: h.progressPercent,
        remarks: h.remarks,
        mediaUrls: h.mediaUrls || [],
        voiceNoteUrl: h.voiceNoteUrl,
        documents: formatDocuments(h.mediaUrls, h.voiceNoteUrl),
        actionAt: h.actionAt,
        actionById: h.actionById,
        actionBy: h.actionBy ? {
            id: h.actionBy.id,
            name: h.actionBy.name,
            email: h.actionBy.email,
        } : null,
        actionByName: h.actionBy?.name || null,
        auditRemarks: h.auditRemarks || null,
        auditMediaUrls: getOnlyAuditMediaUrls(h.auditMediaUrls, h.mediaUrls),
        filesMeta: h.filesMeta || null,
        auditData: h.auditData || null,
        auditStatus: h.auditStatus || null,
        auditedAt: h.auditedAt || null,
        auditedById: h.auditedById || null,
        auditedBy: h.auditedBy ? {
            id: h.auditedBy.id,
            name: h.auditedBy.name,
            email: h.auditedBy.email,
        } : null,
        auditedByName: h.auditedBy?.name || null,
    }));

    return {
        id: item.id,
        requestNumber: item.requestNumber,
        projectId: item.projectId,
        project: item.project ? {
            id: item.project.id,
            projectNumber: item.project.projectNumber,
            projectName: item.project.projectName,
            companyId: item.project.companyId,
            company: item.project.company ? {
                id: item.project.company.id,
                name: item.project.company.name,
                code: item.project.company.code,
                nameCode: item.project.company.nameCode,
                phone: item.project.company.phone,
                email: item.project.company.email,
            } : null,
            cityId: item.project.cityId,
            city: item.project.city ? {
                id: item.project.city.id,
                cityCode: item.project.city.cityCode,
                name: item.project.city.name,
            } : null,
            startDate: item.project.startDate,
            targetCompletionDate: item.project.targetCompletionDate,
            status: item.project.status,
            remarks: item.project.remarks,
        } : null,
        clientId: item.clientId,
        workGroupId: item.workGroupId,
        workGroup: item.workGroup ? {
            id: item.workGroup.id,
            itemWorkGroupId: item.workGroup.itemWorkGroupId,
            itemWorkGroupName: wgName,
            name: wgName,
            description: item.workGroup.description,
        } : null,
        workGroupName: wgName,
        workSubGroupId: item.workSubGroupId,
        workSubGroup: item.workSubGroup ? {
            id: item.workSubGroup.id,
            itemWorkSubGroupId: item.workSubGroup.itemWorkSubGroupId,
            itemWorkSubGroupName: wsgName,
            name: wsgName,
            description: item.workSubGroup.description,
        } : null,
        workSubGroupName: wsgName,
        workItemId: item.workItemId,
        workItem: item.workItem ? {
            id: item.workItem.id,
            itemId: item.workItem.itemId,
            itemCode: item.workItem.itemCode,
            itemName: item.workItem.itemName,
            nameCode: item.workItem.nameCode,
            description: item.workItem.description,
            uom: item.workItem.uom,
        } : null,
        workItemName: wiName,
        targetCompletionDate: item.targetCompletionDate,
        status: item.status,
        progressPercent: item.progressPercent,
        remarks: item.remarks,
        mediaUrls: item.mediaUrls || [],
        voiceNoteUrl: item.voiceNoteUrl,
        documents: formatDocuments(item.mediaUrls, item.voiceNoteUrl),
        createdById: item.createdById,
        createdBy: item.createdBy ? {
            id: item.createdBy.id,
            name: item.createdBy.name,
            email: item.createdBy.email,
        } : null,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
        assignedUsers: assignedUsers,
        assignedToUserId: assignedUsers[0]?.assignedToUserId || null,
        assignedToUserName: assignedUsers[0]?.assignedToUser?.name || null,
        history: history,
    };
}

/**
 * 3.6 Create Work Request (using OPS_WorkItem_Against_Project)
 */
async function createWorkRequest(payload = {}) {
    const {
        projectId,
        workGroupId,
        workSubGroupId,
        workItemId,
        targetCompletionDate,
        createdById,
        remarks,
        mediaUrls,
        voiceNoteUrl,
        clientId,
        status,
        progressPercent,
    } = payload;

    if (!projectId) {
        throw AppError.badRequest('projectId is required');
    }
    if (!workGroupId) {
        throw AppError.badRequest('workGroupId is required');
    }
    if (!workSubGroupId) {
        throw AppError.badRequest('workSubGroupId is required');
    }
    if (!workItemId) {
        throw AppError.badRequest('workItemId is required');
    }

    const project = await prisma.oPS_Project_Header.findUnique({ where: { id: projectId } });
    if (!project) {
        throw AppError.notFound('Project Header not found');
    }

    const requestNumber = await generateRequestNumber();
    const resolvedClientId = clientId || project.clientId || 1000;

    const usersToAssign = parseAssignedUsers(payload);
    const initialStatus = status || (usersToAssign.length > 0 ? 'ASSIGNED' : 'PENDING');

    const workRequest = await prisma.oPS_WorkItem_Against_Project.create({
        data: {
            requestNumber,
            projectId,
            clientId: resolvedClientId,
            workGroupId,
            workSubGroupId,
            workItemId,
            targetCompletionDate: targetCompletionDate ? new Date(targetCompletionDate) : null,
            status: initialStatus,
            progressPercent: progressPercent !== undefined ? parseFloat(progressPercent) : 0.0,
            remarks: remarks || null,
            mediaUrls: mediaUrls || null,
            voiceNoteUrl: voiceNoteUrl || null,
            createdById: createdById || project.createdById,
            history: {
                create: {
                    actionType: 'CREATE',
                    status: initialStatus,
                    progressPercent: progressPercent !== undefined ? parseFloat(progressPercent) : 0.0,
                    remarks: remarks || 'Work request created',
                    mediaUrls: mediaUrls || null,
                    voiceNoteUrl: voiceNoteUrl || null,
                    actionById: createdById || null,
                },
            },
        },
    });

    for (const u of usersToAssign) {
        await prisma.oPS_Assigned_User_Against_WorkItem.create({
            data: {
                workItemAgainstProjectId: workRequest.id,
                assignedToUserId: u.assignedToUserId,
                assignedById: createdById || null,
                role: u.role || 'TECHNICIAN',
                status: u.status || 'ASSIGNED',
            },
        });
    }

    return getWorkRequestById(workRequest.id);
}

/**
 * Update Work Request (using OPS_WorkItem_Against_Project)
 */
async function updateWorkRequest(id, payload) {
    const existing = await prisma.oPS_WorkItem_Against_Project.findUnique({ where: { id } });
    if (!existing) {
        throw AppError.notFound('Work Request not found');
    }

    if ((existing.status || '').toUpperCase() === 'COMPLETED') {
        throw AppError.badRequest('Work request is COMPLETED and cannot be modified');
    }

    const {
        projectId,
        workGroupId,
        workSubGroupId,
        workItemId,
        targetCompletionDate,
        status,
        progressPercent,
        remarks,
        mediaUrls,
        voiceNoteUrl,
        assignedUserIds,
        assignedToUserId,
        actionById,
    } = payload;

    const updateData = {};
    if (projectId !== undefined) updateData.projectId = projectId;
    if (workGroupId !== undefined) updateData.workGroupId = workGroupId;
    if (workSubGroupId !== undefined) updateData.workSubGroupId = workSubGroupId;
    if (workItemId !== undefined) updateData.workItemId = workItemId;
    if (targetCompletionDate !== undefined) updateData.targetCompletionDate = targetCompletionDate ? new Date(targetCompletionDate) : null;
    if (status !== undefined) updateData.status = status;
    if (progressPercent !== undefined) updateData.progressPercent = parseFloat(progressPercent);
    if (remarks !== undefined) updateData.remarks = remarks;
    if (mediaUrls !== undefined) updateData.mediaUrls = mediaUrls;
    if (voiceNoteUrl !== undefined) updateData.voiceNoteUrl = voiceNoteUrl;

    if (Object.keys(updateData).length > 0) {
        await prisma.oPS_WorkItem_Against_Project.update({
            where: { id },
            data: updateData,
        });
    }

    if (payload.assignedUsers !== undefined || payload.assignedUserIds !== undefined || payload.assignedToUserId !== undefined) {
        const usersToAssign = parseAssignedUsers(payload);
        const existingAssigned = await prisma.oPS_Assigned_User_Against_WorkItem.findMany({
            where: { workItemAgainstProjectId: id },
        });

        const existingUserIds = existingAssigned.map(a => a.assignedToUserId);
        const newUserIds = usersToAssign.map(u => u.assignedToUserId);
        const removedUserIds = existingUserIds.filter(uId => !newUserIds.includes(uId));

        const workHasStarted = (existing.status || '').toUpperCase() !== 'PENDING' || (existing.progressPercent || 0) > 0;

        if (removedUserIds.length > 0 && workHasStarted) {
            throw AppError.badRequest(`Work has already started on this work request (status: '${existing.status}'). Existing assigned users cannot be deleted or unassigned.`);
        }

        if (removedUserIds.length > 0) {
            await prisma.oPS_Assigned_User_Against_WorkItem.deleteMany({
                where: {
                    workItemAgainstProjectId: id,
                    assignedToUserId: { in: removedUserIds },
                },
            });
        }

        for (const u of usersToAssign) {
            const alreadyAssigned = existingAssigned.find(a => a.assignedToUserId === u.assignedToUserId);
            if (!alreadyAssigned) {
                await prisma.oPS_Assigned_User_Against_WorkItem.create({
                    data: {
                        workItemAgainstProjectId: id,
                        assignedToUserId: u.assignedToUserId,
                        assignedById: actionById || null,
                        role: u.role || 'TECHNICIAN',
                        status: u.status || 'ASSIGNED',
                    },
                });
            }
        }
    }

    // Record History entry
    await prisma.oPS_WorkItem_History_Against_Project.create({
        data: {
            workItemAgainstProjectId: id,
            actionType: 'UPDATE',
            status: status || existing.status,
            progressPercent: progressPercent !== undefined ? parseFloat(progressPercent) : existing.progressPercent,
            remarks: remarks || 'Work request updated',
            mediaUrls: mediaUrls || null,
            voiceNoteUrl: voiceNoteUrl || null,
            actionById: actionById || null,
        },
    });

    return getWorkRequestById(id);
}


/**
 * Assign / Re-assign users to a Work Request row (OPS_WorkItem_Against_Project)
 */
async function assignWorkRequest(id, payload = {}) {
    const targetWorkRequestId = id
        || payload.id
        || payload.workItemAgainstProjectId
        || payload.assignedUsers?.[0]?.workItemAgainstProjectId;

    if (!targetWorkRequestId) {
        throw AppError.badRequest('Work Request row ID is required (in URL path, header "id", or body "id")');
    }

    const existing = await prisma.oPS_WorkItem_Against_Project.findUnique({ where: { id: targetWorkRequestId } });
    if (!existing) {
        throw AppError.notFound('Work Request not found');
    }

    if ((existing.status || '').toUpperCase() === 'COMPLETED') {
        throw AppError.badRequest('Work request is COMPLETED and user assignments cannot be modified');
    }

    const usersToAssign = parseAssignedUsers(payload);

    if (usersToAssign.length === 0) {
        throw AppError.badRequest('At least one user to assign (in assignedUsers, assignedUserIds, or assignedToUserId) is required');
    }

    const existingAssigned = await prisma.oPS_Assigned_User_Against_WorkItem.findMany({
        where: { workItemAgainstProjectId: targetWorkRequestId },
    });

    const isAlreadyAssigned = existingAssigned.length > 0 || (existing.status || '').toUpperCase() !== 'PENDING';
    if (isAlreadyAssigned) {
        throw AppError.badRequest('Work request is already assigned');
    }

    for (const u of usersToAssign) {
        await prisma.oPS_Assigned_User_Against_WorkItem.create({
            data: {
                workItemAgainstProjectId: targetWorkRequestId,
                assignedToUserId: u.assignedToUserId,
                assignedById: payload.actionById || null,
                role: u.role || 'TECHNICIAN',
                status: u.status || 'ASSIGNED',
            },
        });
    }

    const newStatus = 'ASSIGNED';
    const updateData = { status: newStatus };
    if (payload.mediaUrls && payload.mediaUrls.length > 0) {
        updateData.mediaUrls = payload.mediaUrls;
    }
    if (payload.voiceNoteUrl) {
        updateData.voiceNoteUrl = payload.voiceNoteUrl;
    }

    await prisma.oPS_WorkItem_Against_Project.update({
        where: { id: targetWorkRequestId },
        data: updateData,
    });

    await prisma.oPS_WorkItem_History_Against_Project.create({
        data: {
            workItemAgainstProjectId: targetWorkRequestId,
            actionType: 'ASSIGN',
            status: newStatus,
            progressPercent: existing.progressPercent,
            remarks: payload.remarks || `Assigned ${usersToAssign.length} user(s) to work request`,
            mediaUrls: payload.mediaUrls || null,
            voiceNoteUrl: payload.voiceNoteUrl || null,
            actionById: payload.actionById || null,
        },
    });

    return getWorkRequestById(targetWorkRequestId);
}

/**
 * Delete Work Request
 */
async function deleteWorkRequest(id) {
    const existing = await prisma.oPS_WorkItem_Against_Project.findUnique({ where: { id } });
    if (!existing) {
        throw AppError.notFound('Work Request not found');
    }

    if ((existing.status || '').toUpperCase() === 'COMPLETED') {
        throw AppError.badRequest('Work request is COMPLETED and cannot be deleted');
    }

    await prisma.oPS_WorkItem_Against_Project.delete({ where: { id } });
    return { message: 'Work Request deleted successfully' };
}

/**
 * Get Work Request Details by ID
 */
async function getWorkRequestById(id) {
    if (!id) {
        throw AppError.badRequest('Work Request ID is required');
    }
    const item = await prisma.oPS_WorkItem_Against_Project.findUnique({
        where: { id },
        include: {
            project: {
                include: {
                    company: true,
                    city: true,
                },
            },
            workGroup: {
                include: { itemWorkGroup: true },
            },
            workSubGroup: {
                include: { itemWorkSubGroup: true },
            },
            workItem: true,
            createdBy: {
                select: { id: true, name: true, email: true },
            },
            assignedUsers: {
                include: {
                    assignedToUser: { select: { id: true, name: true, code: true, nameCode: true, email: true, mobile: true } },
                },
            },
            history: {
                include: {
                    actionBy: { select: { id: true, name: true, email: true } },
                    auditedBy: { select: { id: true, name: true, email: true } },
                },
                orderBy: { actionAt: 'desc' },
            },
        },
    });

    if (!item) {
        throw AppError.notFound('Work Request not found');
    }

    return formatWorkRequest(item);
}

/**
 * View History Timeline for Work Request
 */
async function getWorkRequestHistory(id) {
    if (!id) {
        throw AppError.badRequest('Work Request ID is required');
    }
    const existing = await prisma.oPS_WorkItem_Against_Project.findUnique({ where: { id }, select: { id: true } });
    if (!existing) {
        throw AppError.notFound('Work Request not found');
    }

    const history = await prisma.oPS_WorkItem_History_Against_Project.findMany({
        where: { workItemAgainstProjectId: id },
        include: {
            actionBy: { select: { id: true, name: true, email: true } },
            auditedBy: { select: { id: true, name: true, email: true } },
        },
        orderBy: { actionAt: 'desc' },
    });

    return {
        message: 'Work Request History retrieved successfully',
        data: history.map(h => ({
            id: h.id,
            workItemAgainstProjectId: h.workItemAgainstProjectId,
            actionType: h.actionType,
            status: h.status,
            progressPercent: h.progressPercent,
            remarks: h.remarks,
            mediaUrls: h.mediaUrls || [],
            voiceNoteUrl: h.voiceNoteUrl,
            actionAt: h.actionAt,
            actionById: h.actionById,
            actionBy: h.actionBy ? {
                id: h.actionBy.id,
                name: h.actionBy.name,
                email: h.actionBy.email,
            } : null,
            actionByName: h.actionBy?.name || null,
            auditRemarks: h.auditRemarks || null,
            auditMediaUrls: getOnlyAuditMediaUrls(h.auditMediaUrls, h.mediaUrls),
            filesMeta: h.filesMeta || null,
            auditData: h.auditData || null,
            auditStatus: h.auditStatus || null,
            auditedAt: h.auditedAt || null,
            auditedById: h.auditedById || null,
            auditedBy: h.auditedBy ? {
                id: h.auditedBy.id,
                name: h.auditedBy.name,
                email: h.auditedBy.email,
            } : null,
            auditedByName: h.auditedBy?.name || null,
        })),
    };
}

/**
 * Action Status Update (Start, Hold, Resume, Complete)
 */
async function updateWorkItemStatus(id, payload) {
    const { actionType, status, progressPercent, remarks, mediaUrls, voiceNoteUrl, actionById } = payload;

    const existing = await prisma.oPS_WorkItem_Against_Project.findUnique({ where: { id } });
    if (!existing) {
        throw AppError.notFound('Work Request not found');
    }

    const currentStatus = (existing.status || 'PENDING').toUpperCase();

    if (currentStatus === 'COMPLETED') {
        throw AppError.badRequest('Work request is COMPLETED and no further actions or changes are allowed');
    }

    // Validation rules for status transitions
    if (actionType === 'START') {
        if (!['PENDING', 'ASSIGNED'].includes(currentStatus)) {
            throw AppError.badRequest(`Work request can only be started when status is PENDING or ASSIGNED (current status is '${existing.status}')`);
        }
    }
    if (actionType === 'HOLD' && !['STARTED', 'RESUME', 'RESUMED'].includes(currentStatus)) {
        throw AppError.badRequest(`Work request can only be put on hold when status is STARTED or RESUME (current status is '${existing.status}')`);
    }
    if (actionType === 'RESUME' && currentStatus !== 'HOLD') {
        throw AppError.badRequest(`Work request can only be resumed when status is HOLD (current status is '${existing.status}')`);
    }
    if (actionType === 'COMPLETE' && !['STARTED', 'RESUME', 'RESUMED'].includes(currentStatus)) {
        throw AppError.badRequest(`Work request can only be completed when status is STARTED or RESUME (current status is '${existing.status}')`);
    }

    const newProgress = progressPercent !== undefined ? parseFloat(progressPercent) : existing.progressPercent;

    const updated = await prisma.oPS_WorkItem_Against_Project.update({
        where: { id },
        data: {
            status,
            progressPercent: newProgress,
            ...(remarks ? { remarks } : {}),
            ...(mediaUrls ? { mediaUrls } : {}),
            ...(voiceNoteUrl ? { voiceNoteUrl } : {}),
        },
    });

    await prisma.oPS_WorkItem_History_Against_Project.create({
        data: {
            workItemAgainstProjectId: id,
            actionType: actionType || status,
            status,
            progressPercent: newProgress,
            remarks: remarks || `Action ${actionType || status} performed`,
            mediaUrls: mediaUrls || null,
            voiceNoteUrl: voiceNoteUrl || null,
            actionById: actionById || null,
        },
    });

    const actionMessages = {
        START: 'Work request started successfully',
        HOLD: 'Work request put on hold successfully',
        RESUME: 'Work request resumed successfully',
        COMPLETE: 'Work request completed successfully',
    };
    const message = actionMessages[actionType] || `Work request status updated to ${status} successfully`;

    const data = await getWorkRequestById(updated.id);
    return {
        message,
        data,
    };
}

const startWorkRequest = (id, payload) => updateWorkItemStatus(id, { ...payload, actionType: 'START', status: 'STARTED' });
const holdWorkRequest = (id, payload) => updateWorkItemStatus(id, { ...payload, actionType: 'HOLD', status: 'HOLD' });
const resumeWorkRequest = (id, payload) => updateWorkItemStatus(id, { ...payload, actionType: 'RESUME', status: 'RESUME' });
const completeWorkRequest = (id, payload) => updateWorkItemStatus(id, { ...payload, actionType: 'COMPLETE', status: 'COMPLETED', progressPercent: 100.0 });

/**
 * Create Project Jobsheet
 */
async function createProjectJobsheet(payload = {}) {
    let bodyData = payload;
    if (typeof payload.data === 'string') {
        try {
            bodyData = JSON.parse(payload.data);
        } catch (e) {
            bodyData = payload;
        }
    } else if (payload.data && typeof payload.data === 'object') {
        bodyData = payload.data;
    }

    const mergedPayload = { ...payload, ...bodyData };
    const { projectId, items, createdById, workGroupId } = mergedPayload;

    if (!projectId) {
        throw AppError.badRequest('projectId is required');
    }

    if (!Array.isArray(items) || items.length === 0) {
        if (workGroupId) {
            return createWorkRequest(mergedPayload);
        }
        throw AppError.badRequest('At least one work group / item is required in items array');
    }

    const createdRequests = [];
    for (const item of items) {
        const created = await createWorkRequest({
            projectId,
            createdById,
            ...item,
        });
        createdRequests.push(created);
    }

    return {
        message: 'Project jobsheet created successfully',
        data: createdRequests,
    };
}

/**
 * 4.2 Dashboard (POST API): List of work projects assigned to current user (or all projects for Admin)
 */
async function getDashboardProjects(user, queryParams = {}) {
    const userId = user?.id;
    const userRole = user?.role;
    const isAdmin = userRole && (userRole.toLowerCase().includes('admin') || userRole === 'Super Admin' || userRole === 'Admin');

    let rawClientId = queryParams.clientId ?? queryParams.filters?.clientId ?? queryParams.query?.clientId;
    if (rawClientId === undefined || rawClientId === null || rawClientId === '') {
        if (!isAdmin && user?.clientId) {
            rawClientId = user.clientId;
        }
    } else if (!isAdmin && user?.clientId) {
        rawClientId = user.clientId;
    }
    const clientId = parseClientId(rawClientId);
    const targetCityId = queryParams.cityId || queryParams.city || queryParams.filters?.cityId || null;

    const where = {};
    if (!isAdmin && userId) {
        where.assignedUsers = { some: { assignedToUserId: userId } };
    }
    if (clientId !== undefined) {
        where.clientId = clientId;
    }
    if (targetCityId) {
        where.project = {
            OR: [
                { cityId: targetCityId },
                { city: { cityCode: { equals: targetCityId, mode: 'insensitive' } } },
                { city: { name: { equals: targetCityId, mode: 'insensitive' } } },
            ]
        };
    }

    let workItems = await prisma.oPS_WorkItem_Against_Project.findMany({
        where,
        include: {
            project: {
                include: {
                    city: { select: { id: true, cityCode: true, name: true } },
                    company: {
                        select: {
                            id: true,
                            name: true,
                            code: true,
                            client: { select: { id: true, name: true, displayName: true } },
                        },
                    },
                },
            },
        },
        orderBy: { createdAt: 'desc' },
    });

    if (workItems.length === 0 && isAdmin) {
        const projectWhere = {};
        if (clientId) projectWhere.clientId = clientId;
        if (targetCityId) {
            projectWhere.OR = [
                { cityId: targetCityId },
                { city: { cityCode: { equals: targetCityId, mode: 'insensitive' } } },
                { city: { name: { equals: targetCityId, mode: 'insensitive' } } },
            ];
        }

        const projects = await prisma.oPS_Project_Header.findMany({
            where: projectWhere,
            include: {
                city: { select: { id: true, cityCode: true, name: true } },
                company: {
                    select: {
                        id: true,
                        name: true,
                        code: true,
                        client: { select: { id: true, name: true, displayName: true } },
                    },
                },
                workItemProjects: { select: { workGroupId: true } },
            },
            orderBy: { createdAt: 'desc' },
        });

        const fallbackCityMap = new Map();
        for (const p of projects) {
            const cId = p.cityId || p.city?.id || 'UNASSIGNED';
            const cName = p.city?.name || 'Unassigned City';
            const cCode = p.city?.cityCode || 'N/A';

            if (!fallbackCityMap.has(cId)) {
                fallbackCityMap.set(cId, {
                    cityId: cId,
                    cityName: cName,
                    cityCode: cCode,
                    projects: [],
                });
            }

            const wgCount = new Set(p.workItemProjects.map(w => w.workGroupId).filter(Boolean)).size;
            fallbackCityMap.get(cId).projects.push({
                projectId: p.id,
                projectName: p.projectName,
                clientName: p.company?.client?.displayName || p.company?.client?.name || p.company?.name || 'Client N/A',
                assignedWorkGroupCount: wgCount,
            });
        }

        return {
            message: 'Dashboard work projects retrieved successfully',
            data: Array.from(fallbackCityMap.values()).map(c => ({
                cityId: c.cityId,
                cityName: c.cityName,
                cityCode: c.cityCode,
                projectCount: c.projects.length,
                assignedWorkGroupCount: c.projects.reduce((acc, curr) => acc + curr.assignedWorkGroupCount, 0),
                projects: c.projects,
            })),
        };
    }

    const cityMap = new Map();

    for (const item of workItems) {
        const cId = item.project?.cityId || item.project?.city?.id || 'UNASSIGNED';
        const cName = item.project?.city?.name || 'Unassigned City';
        const cCode = item.project?.city?.cityCode || 'N/A';
        const pId = item.projectId;
        if (!pId) continue;

        const pName = item.project?.projectName || 'General Project';
        const clientName = item.project?.company?.client?.displayName || item.project?.company?.client?.name || item.project?.company?.name || 'Client N/A';

        if (!cityMap.has(cId)) {
            cityMap.set(cId, {
                cityId: cId,
                cityName: cName,
                cityCode: cCode,
                projectMap: new Map(),
            });
        }

        const cityObj = cityMap.get(cId);
        if (!cityObj.projectMap.has(pId)) {
            cityObj.projectMap.set(pId, {
                projectId: pId,
                projectName: pName,
                clientName: clientName,
                workGroupSet: new Set(),
            });
        }

        if (item.workGroupId) {
            cityObj.projectMap.get(pId).workGroupSet.add(item.workGroupId);
        }
    }

    const data = Array.from(cityMap.values()).map(city => {
        const projectsList = Array.from(city.projectMap.values()).map(p => ({
            projectId: p.projectId,
            projectName: p.projectName,
            clientName: p.clientName,
            assignedWorkGroupCount: p.workGroupSet.size,
        }));

        const totalWorkGroupsSet = new Set();
        city.projectMap.forEach(p => {
            p.workGroupSet.forEach(wgId => totalWorkGroupsSet.add(wgId));
        });

        return {
            cityId: city.cityId,
            cityName: city.cityName,
            cityCode: city.cityCode,
            projectCount: projectsList.length,
            assignedWorkGroupCount: totalWorkGroupsSet.size,
            projects: projectsList,
        };
    });

    return {
        message: 'Dashboard work projects retrieved successfully',
        data,
    };
}

/**
 * 4.3 Work Group Assigned Display (PUT API): Based on projectId, returns Client Name, Project Name, City, Start Date & Work Groups
 */
async function getProjectWorkGroups(targetProjectId, user, queryParams = {}) {
    const projectId = targetProjectId || queryParams.projectId;
    if (!projectId) {
        throw AppError.badRequest('projectId is required (pass in URL parameter, request body "projectId", or header)');
    }

    const userId = user?.id;
    const userRole = user?.role;
    const isAdmin = userRole && (userRole.toLowerCase().includes('admin') || userRole === 'Super Admin' || userRole === 'Admin');

    const project = await prisma.oPS_Project_Header.findUnique({
        where: { id: projectId },
        include: {
            city: { select: { name: true } },
            company: {
                select: {
                    name: true,
                    client: { select: { name: true, displayName: true } }
                }
            },
        },
    });

    if (!project) {
        throw AppError.notFound('Project not found');
    }

    const where = { projectId };
    if (!isAdmin && userId) {
        where.assignedUsers = { some: { assignedToUserId: userId } };
    }

    const workItems = await prisma.oPS_WorkItem_Against_Project.findMany({
        where,
        include: {
            workGroup: {
                include: { itemWorkGroup: true },
            },
            workSubGroup: {
                include: { itemWorkSubGroup: true },
            },
            workItem: true,
            assignedUsers: {
                include: {
                    assignedToUser: { select: { id: true, name: true, code: true, email: true } },
                },
            },
        },
        orderBy: { createdAt: 'asc' },
    });

    const clientName = project.company?.client?.displayName || project.company?.client?.name || project.company?.name || 'Client N/A';
    const projectName = project.projectName || 'Project N/A';
    const city = project.city?.name || 'City N/A';
    const startDate = project.startDate || project.createdAt;

    const workGroupMap = new Map();
    for (const item of workItems) {
        const wgId = item.workGroupId || 'general-group';
        const wgName = item.workGroup?.itemWorkGroupName || item.workGroup?.itemWorkGroup?.codeValue || item.workGroup?.name || 'General Workgroup';
        const wsgName = item.workSubGroup?.itemWorkSubGroupName || item.workSubGroup?.itemWorkSubGroup?.codeValue || item.workSubGroup?.name || null;

        if (!workGroupMap.has(wgId)) {
            workGroupMap.set(wgId, {
                workGroupId: wgId,
                workGroupName: wgName,
                workItemMap: new Map(),
            });
        }

        const itemObj = {
            id: item.id,
            requestNumber: item.requestNumber,
            workItemId: item.workItemId,
            workItemName: item.workItem?.itemName || item.workItem?.nameCode || item.workItem?.name || 'Work Item',
            workItemCode: item.workItem?.itemCode || null,
            workSubGroupId: item.workSubGroupId,
            workSubGroupName: wsgName,
            status: item.status || 'PENDING',
            progressPercent: item.progressPercent || 0.0,
            targetCompletionDate: item.targetCompletionDate || null,
            remarks: item.remarks || null,
            assignedUsers: (item.assignedUsers || []).map(au => ({
                id: au.id,
                assignedToUserId: au.assignedToUserId,
                assignedToUserName: au.assignedToUser?.name || null,
            })),
        };

        workGroupMap.get(wgId).workItemMap.set(item.id, itemObj);
    }

    const workGroupsList = Array.from(workGroupMap.values()).map(wg => {
        const itemsList = Array.from(wg.workItemMap.values());
        return {
            workGroupId: wg.workGroupId,
            workGroupName: wg.workGroupName,
            assignedWorkItemCount: itemsList.length,
            workItems: itemsList,
        };
    });

    return {
        message: 'Work group assigned details retrieved successfully',
        data: {
            projectId: project.id,
            clientName,
            projectName,
            city,
            startDate,
            workGroups: workGroupsList,
        },
    };
}

/**
 * Search / List Work Requests with status-wise counts & pagination
 */
async function searchWorkRequests(user, payload = {}) {
    const page = parseInt(payload.page || payload.query?.page || 1, 10);
    const limit = parseInt(payload.limit || payload.query?.limit || 10, 10);
    const skip = (page - 1) * limit;

    const userRole = user?.role;
    const isAdmin = userRole && (userRole.toLowerCase().includes('admin') || userRole === 'Super Admin' || userRole === 'Admin');

    let rawClientId = payload.clientId ?? payload.filters?.clientId ?? payload.query?.clientId;

    if (rawClientId === undefined || rawClientId === null || rawClientId === '') {
        if (user?.clientId) {
            rawClientId = user.clientId;
        }
    } else if (!isAdmin && user?.clientId) {
        rawClientId = user.clientId;
    }

    const clientId = parseClientId(rawClientId);

    const where = {};
    if (clientId !== undefined) {
        where.clientId = clientId;
    }
    const projectId = payload.projectId || payload.filters?.projectId;
    if (projectId) {
        where.projectId = projectId;
    }

    const searchKey = payload.search || payload.searchKey || payload.filters?.search || payload.filters?.searchKey;
    if (searchKey && typeof searchKey === 'string' && searchKey.trim()) {
        const queryStr = searchKey.trim();
        where.OR = [
            { requestNumber: { contains: queryStr, mode: 'insensitive' } },
            { remarks: { contains: queryStr, mode: 'insensitive' } },
            { project: { projectName: { contains: queryStr, mode: 'insensitive' } } },
        ];
    }

    if (!isAdmin && user?.id) {
        where.assignedUsers = { some: { assignedToUserId: user.id } };
    }

    const countWhere = { ...where };

    const targetStatus = payload.status || payload.filters?.status;
    if (targetStatus) {
        where.status = String(targetStatus).toUpperCase();
    }

    const totalCount = await prisma.oPS_WorkItem_Against_Project.count({ where });

    const statusGroup = await prisma.oPS_WorkItem_Against_Project.groupBy({
        by: ['status'],
        where: countWhere,
        _count: { status: true },
    });

    const statusCounts = {
        PENDING: 0,
        ASSIGNED: 0,
        STARTED: 0,
        HOLD: 0,
        COMPLETED: 0,
    };

    statusGroup.forEach(g => {
        if (g.status) {
            const key = g.status.toUpperCase();
            statusCounts[key] = (statusCounts[key] || 0) + g._count.status;
        }
    });

    const items = await prisma.oPS_WorkItem_Against_Project.findMany({
        where,
        include: {
            project: {
                include: {
                    company: {
                        select: {
                            id: true,
                            name: true,
                            code: true,
                            client: { select: { id: true, name: true, displayName: true } },
                        },
                    },
                    city: { select: { id: true, name: true, cityCode: true } },
                },
            },
            workGroup: true,
            workSubGroup: true,
            workItem: true,
            createdBy: { select: { id: true, name: true, email: true } },
            assignedUsers: {
                include: {
                    assignedToUser: { select: { id: true, name: true, code: true, email: true, mobile: true } },
                },
            },
            history: {
                orderBy: { actionAt: 'desc' },
                include: { actionBy: { select: { id: true, name: true, email: true } } },
            },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
    });

    const formattedItems = items.map(formatWorkRequest);

    return {
        message: 'Data loaded',
        data: {
            data: formattedItems,
            totalRecords: totalCount,
            totalPages: Math.ceil(totalCount / limit) || 1,
            currentPage: page,
            statusCounts,
        },
    };
}

/**
 * Audit Work Request History
 */
async function auditWorkRequestHistory(id, payload = {}) {
    if (!id) {
        throw AppError.badRequest('ID parameter is required');
    }

    const { remarks, mediaUrls, filesMeta, auditStatus, auditedById, actionById, ...restData } = payload;
    const actorId = auditedById || actionById || null;

    let historyItem = await prisma.oPS_WorkItem_History_Against_Project.findUnique({
        where: { id },
        include: { workItemAgainstProject: true },
    });

    let targetWorkRequestId = null;

    if (historyItem) {
        targetWorkRequestId = historyItem.workItemAgainstProjectId;
    } else {
        const workRequest = await prisma.oPS_WorkItem_Against_Project.findUnique({ where: { id } });
        if (!workRequest) {
            throw AppError.notFound('Work Request or History entry not found for the given ID');
        }
        targetWorkRequestId = workRequest.id;

        historyItem = await prisma.oPS_WorkItem_History_Against_Project.findFirst({
            where: { workItemAgainstProjectId: targetWorkRequestId },
            orderBy: { actionAt: 'desc' },
        });

        if (!historyItem) {
            historyItem = await prisma.oPS_WorkItem_History_Against_Project.create({
                data: {
                    workItemAgainstProjectId: targetWorkRequestId,
                    actionType: 'AUDIT',
                    status: workRequest.status || 'PENDING',
                    progressPercent: workRequest.progressPercent || 0,
                    remarks: remarks || 'Audit entry created',
                    actionById: actorId,
                },
                include: { workItemAgainstProject: true },
            });
        }
    }

    const existingAuditMediaUrls = getOnlyAuditMediaUrls(historyItem.auditMediaUrls, historyItem.mediaUrls);
    const newMediaUrls = Array.isArray(mediaUrls) ? mediaUrls : (mediaUrls ? [mediaUrls] : []);
    const mergedAuditMediaUrls = [...new Set([...existingAuditMediaUrls, ...newMediaUrls])];

    const updatedHistory = await prisma.oPS_WorkItem_History_Against_Project.update({
        where: { id: historyItem.id },
        data: {
            auditRemarks: remarks || historyItem.auditRemarks || null,
            auditMediaUrls: mergedAuditMediaUrls,
            filesMeta: filesMeta !== undefined ? filesMeta : historyItem.filesMeta,
            auditData: Object.keys(restData).length > 0 ? restData : (historyItem.auditData || { remarks }),
            auditStatus: auditStatus || 'AUDITED',
            auditedById: actorId || historyItem.auditedById,
            auditedAt: new Date(),
        },
        include: {
            actionBy: { select: { id: true, name: true, email: true } },
            auditedBy: { select: { id: true, name: true, email: true } },
        },
    });

    const workRequestData = await getWorkRequestById(targetWorkRequestId);

    return {
        message: 'Work Request history audit updated successfully',
        data: {
            historyAudit: {
                id: updatedHistory.id,
                workItemAgainstProjectId: updatedHistory.workItemAgainstProjectId,
                actionType: updatedHistory.actionType,
                status: updatedHistory.status,
                remarks: updatedHistory.remarks,
                auditRemarks: updatedHistory.auditRemarks || null,
                auditMediaUrls: getOnlyAuditMediaUrls(updatedHistory.auditMediaUrls, updatedHistory.mediaUrls),
                filesMeta: updatedHistory.filesMeta || null,
                auditData: updatedHistory.auditData || null,
                auditStatus: updatedHistory.auditStatus || 'AUDITED',
                auditedAt: updatedHistory.auditedAt,
                auditedById: updatedHistory.auditedById,
                auditedBy: updatedHistory.auditedBy ? {
                    id: updatedHistory.auditedBy.id,
                    name: updatedHistory.auditedBy.name,
                    email: updatedHistory.auditedBy.email,
                } : null,
                auditedByName: updatedHistory.auditedBy?.name || null,
            },
            workRequest: workRequestData,
        },
    };
}

/**
 * 4.4 City List (POST API): Show list of Unique Cities from Project Master (City Code & City Name)
 */
async function getProjectCities(user, queryParams = {}) {
    const userId = user?.id;
    const userRole = user?.role;
    const isAdmin = userRole && (userRole.toLowerCase().includes('admin') || userRole === 'Super Admin' || userRole === 'Admin');

    let rawClientId = queryParams.clientId ?? queryParams.filters?.clientId ?? queryParams.query?.clientId;
    if (rawClientId === undefined || rawClientId === null || rawClientId === '') {
        if (!isAdmin && user?.clientId) {
            rawClientId = user.clientId;
        }
    } else if (!isAdmin && user?.clientId) {
        rawClientId = user.clientId;
    }
    const clientId = parseClientId(rawClientId);

    let projectWhere = {};
    if (clientId !== undefined) {
        projectWhere.clientId = clientId;
    }

    if (!isAdmin && userId) {
        const assignedWorkItems = await prisma.oPS_WorkItem_Against_Project.findMany({
            where: {
                assignedUsers: { some: { assignedToUserId: userId } },
                ...(clientId ? { clientId } : {}),
            },
            select: { projectId: true },
        });
        const assignedProjectIds = [...new Set(assignedWorkItems.map(w => w.projectId).filter(Boolean))];
        projectWhere.id = { in: assignedProjectIds };
    }

    const projects = await prisma.oPS_Project_Header.findMany({
        where: projectWhere,
        include: {
            city: { select: { id: true, cityCode: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
    });

    const cityMap = new Map();
    for (const p of projects) {
        if (!p.city || !p.city.id) continue;
        if (!cityMap.has(p.city.id)) {
            cityMap.set(p.city.id, {
                cityId: p.city.id,
                cityCode: p.city.cityCode || 'N/A',
                cityName: p.city.name || 'N/A',
            });
        }
    }

    return {
        message: 'Project cities retrieved successfully',
        data: Array.from(cityMap.values()),
    };
}

module.exports = {
    generateRequestNumber,
    createWorkRequest,
    updateWorkRequest,
    assignWorkRequest,
    deleteWorkRequest,
    getWorkRequestById,
    getWorkRequestHistory,
    auditWorkRequestHistory,
    updateWorkItemStatus,
    startWorkRequest,
    holdWorkRequest,
    resumeWorkRequest,
    completeWorkRequest,
    createProjectJobsheet,
    getDashboardProjects,
    getProjectWorkGroups,
    getProjectCities,
    searchWorkRequests,
};

