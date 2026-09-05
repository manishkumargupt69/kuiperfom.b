const prisma = require('../../../shared/prisma/prisma');
const AppError = require('../../../shared/errors/AppError');

/**
 * Format Work Request record into clean list output (8 requested fields + id)
 */
function formatWorkRequestList(req) {
    if (!req) return null;
    const wgName = req.workGroup?.itemWorkGroupName || req.workGroup?.itemWorkGroup?.codeValue || req.workGroup?.itemWorkGroup?.codeName || req.workGroup?.groupName || req.workGroup?.description || null;
    const wsgName = req.workSubGroup?.itemWorkSubGroupName || req.workSubGroup?.itemWorkSubGroup?.codeValue || req.workSubGroup?.itemWorkSubGroup?.codeName || req.workSubGroup?.subGroupName || req.workSubGroup?.description || null;
    const wiName = req.workItem?.itemName || req.workItem?.description || req.workItem?.itemCode || req.workItem?.name || null;

    return {
        id: req.id,
        requestNumber: req.requestNumber,
        workGroupName: wgName,
        workSubGroupName: wsgName,
        workItemName: wiName,
        targetCompletionDate: req.targetCompletionDate,
        status: req.status,
        progressPercent: req.progressPercent,
        remarks: req.remarks,
    };
}

/**
 * Format Work Request record into full detailed output
 */
function formatWorkRequest(req) {
    if (!req) return null;
    const wgName = req.workGroup?.itemWorkGroupName || req.workGroup?.itemWorkGroup?.codeValue || req.workGroup?.itemWorkGroup?.codeName || req.workGroup?.groupName || req.workGroup?.description || null;
    const wsgName = req.workSubGroup?.itemWorkSubGroupName || req.workSubGroup?.itemWorkSubGroup?.codeValue || req.workSubGroup?.itemWorkSubGroup?.codeName || req.workSubGroup?.subGroupName || req.workSubGroup?.description || null;
    const wiName = req.workItem?.itemName || req.workItem?.description || req.workItem?.itemCode || req.workItem?.name || null;

    return {
        id: req.id,
        requestNumber: req.requestNumber,
        workGroupId: req.workGroupId,
        workGroupName: wgName,
        workGroupCode: req.workGroup?.groupCode || req.workGroup?.code || null,
        workSubGroupId: req.workSubGroupId,
        workSubGroupName: wsgName,
        workSubGroupCode: req.workSubGroup?.subGroupCode || req.workSubGroup?.code || null,
        workItemId: req.workItemId,
        workItemName: wiName,
        workItemCode: req.workItem?.itemCode || req.workItem?.code || null,
        targetCompletionDate: req.targetCompletionDate,
        assignedToUserId: req.assignedToUserId,
        assignedToUserName: req.assignedToUser?.name || null,
        assignedToUserEmail: req.assignedToUser?.email || null,
        createdById: req.createdById,
        createdByUserName: req.createdBy?.name || null,
        status: req.status,
        progressPercent: req.progressPercent,
        remarks: req.remarks,
        mediaUrls: req.mediaUrls || [],
        voiceNoteUrl: req.voiceNoteUrl,
        createdAt: req.createdAt,
        updatedAt: req.updatedAt || req.createdAt,
        ...(req.history ? {
            history: req.history.map(h => ({
                id: h.id,
                status: h.status,
                progressPercent: h.progressPercent,
                remarks: h.remarks,
                mediaUrls: h.mediaUrls || [],
                voiceNoteUrl: h.voiceNoteUrl,
                actionAt: h.actionAt,
                actionById: h.actionById,
                actionByName: h.actionBy?.name || null,
            }))
        } : {}),
    };
}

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
            workGroup: {
                include: { itemWorkGroup: true },
            },
            workSubGroup: {
                include: { itemWorkSubGroup: true },
            },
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

    return formatWorkRequest(request);
}

/**
 * Edit Work Request
 */
async function updateWorkRequest(id, payload) {
    const existing = await prisma.oPS_Work_Request.findUnique({ where: { id } });
    if (!existing) {
        throw AppError.notFound('Work Request not found');
    }

    if (existing.status === 'COMPLETED') {
        throw AppError.unprocessable('Work Request is already COMPLETED and cannot be edited');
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
            workGroup: {
                include: { itemWorkGroup: true },
            },
            workSubGroup: {
                include: { itemWorkSubGroup: true },
            },
            workItem: true,
            assignedToUser: { select: { id: true, name: true, email: true } },
            createdBy: { select: { id: true, name: true, email: true } },
            history: {
                include: { actionBy: { select: { id: true, name: true } } },
                orderBy: { actionAt: 'desc' },
            },
        },
    });

    return formatWorkRequest(updated);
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

    if (existing.status === 'COMPLETED') {
        throw AppError.unprocessable('Work Request is already COMPLETED and cannot be modified');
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
        }
    });

    return formatWorkRequest(updated);
}

/**
 * Explicit Action Button: Start Work Request
 */
async function startWorkRequest(id, payload) {
    const existing = await prisma.oPS_Work_Request.findUnique({ where: { id }, select: { status: true } });
    if (!existing) {
        throw AppError.notFound('Work Request not found');
    }
    if (existing.status === 'COMPLETED') {
        throw AppError.unprocessable('Work Request is already COMPLETED and cannot be started');
    }
    return updateWorkRequestStatus(id, {
        ...payload,
        status: 'STARTED',
    });
}

/**
 * Explicit Action Button: Complete Work Request
 */
async function completeWorkRequest(id, payload) {
    const existing = await prisma.oPS_Work_Request.findUnique({ where: { id }, select: { status: true } });
    if (!existing) {
        throw AppError.notFound('Work Request not found');
    }
    if (existing.status === 'COMPLETED') {
        throw AppError.unprocessable('Work Request is already COMPLETED');
    }
    return updateWorkRequestStatus(id, {
        ...payload,
        status: 'COMPLETED',
        progressPercent: payload.progressPercent !== undefined ? parseFloat(payload.progressPercent) : 100.0,
    });
}

/**
 * Explicit Action Button: Hold Work Request
 */
async function holdWorkRequest(id, payload) {
    const existing = await prisma.oPS_Work_Request.findUnique({ where: { id }, select: { status: true } });
    if (!existing) {
        throw AppError.notFound('Work Request not found');
    }
    if (existing.status !== 'STARTED') {
        throw AppError.unprocessable('Work Request can only be placed on HOLD when it is in STARTED status');
    }
    return updateWorkRequestStatus(id, {
        ...payload,
        status: 'HOLD',
    });
}

/**
 * Explicit Action Button: Resume Work Request
 */
async function resumeWorkRequest(id, payload) {
    const existing = await prisma.oPS_Work_Request.findUnique({ where: { id }, select: { status: true } });
    if (!existing) {
        throw AppError.notFound('Work Request not found');
    }
    if (existing.status !== 'HOLD') {
        throw AppError.unprocessable('Work Request can only be RESUMED when it is in HOLD status');
    }
    return updateWorkRequestStatus(id, {
        ...payload,
        status: 'STARTED',
        remarks: payload.remarks || 'Work request resumed',
    });
}

/**
 * Explicit Action Button: Add Photo / Video
 */
async function addPhotoVideo(id, payload) {
    const { mediaUrls, remarks, actionById } = payload;
    const existing = await prisma.oPS_Work_Request.findUnique({ where: { id } });
    if (!existing) {
        throw AppError.notFound('Work Request not found');
    }

    const currentMedia = Array.isArray(existing.mediaUrls) ? existing.mediaUrls : [];
    const newMedia = Array.isArray(mediaUrls) ? mediaUrls : (mediaUrls ? [mediaUrls] : []);
    const mergedMedia = [...new Set([...currentMedia, ...newMedia])];

    const updated = await prisma.oPS_Work_Request.update({
        where: { id },
        data: {
            mediaUrls: mergedMedia,
            history: {
                create: {
                    status: existing.status,
                    progressPercent: existing.progressPercent,
                    remarks: remarks || 'Photo/Video attached',
                    mediaUrls: newMedia,
                    actionById: actionById || null,
                },
            },
        },
        include: {
            workGroup: { include: { itemWorkGroup: true } },
            workSubGroup: { include: { itemWorkSubGroup: true } },
            workItem: true,
            assignedToUser: { select: { id: true, name: true, email: true } },
            createdBy: { select: { id: true, name: true, email: true } },
            history: {
                include: { actionBy: { select: { id: true, name: true } } },
                orderBy: { actionAt: 'desc' },
            },
        },
    });

    return formatWorkRequest(updated);
}

/**
 * Explicit Action Button: Add Voice Note
 */
async function addVoiceNote(id, payload) {
    const { voiceNoteUrl, remarks, actionById } = payload;
    const existing = await prisma.oPS_Work_Request.findUnique({ where: { id } });
    if (!existing) {
        throw AppError.notFound('Work Request not found');
    }

    const updated = await prisma.oPS_Work_Request.update({
        where: { id },
        data: {
            voiceNoteUrl: voiceNoteUrl || existing.voiceNoteUrl,
            history: {
                create: {
                    status: existing.status,
                    progressPercent: existing.progressPercent,
                    remarks: remarks || 'Voice Note attached',
                    voiceNoteUrl: voiceNoteUrl || null,
                    actionById: actionById || null,
                },
            },
        },
        include: {
            workGroup: { include: { itemWorkGroup: true } },
            workSubGroup: { include: { itemWorkSubGroup: true } },
            workItem: true,
            assignedToUser: { select: { id: true, name: true, email: true } },
            createdBy: { select: { id: true, name: true, email: true } },
            history: {
                include: { actionBy: { select: { id: true, name: true } } },
                orderBy: { actionAt: 'desc' },
            },
        },
    });

    return formatWorkRequest(updated);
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
            { workGroup: { itemWorkGroupName: { contains: search, mode: 'insensitive' } } },
            { workSubGroup: { itemWorkSubGroupName: { contains: search, mode: 'insensitive' } } },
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
                workGroup: {
                    include: { itemWorkGroup: true },
                },
                workSubGroup: {
                    include: { itemWorkSubGroup: true },
                },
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

    const formattedList = items.map(formatWorkRequestList);

    return {
        data: formattedList,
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
            workGroup: {
                include: { itemWorkGroup: true },
            },
            workSubGroup: {
                include: { itemWorkSubGroup: true },
            },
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

    return formatWorkRequest(request);
}

/**
 * View History Timeline for Work Request
 */
async function getWorkRequestHistory(id) {
    const existing = await prisma.oPS_Work_Request.findUnique({ where: { id }, select: { id: true } });
    if (!existing) {
        throw AppError.notFound('Work Request not found');
    }

    const history = await prisma.oPS_Work_Request_History.findMany({
        where: { workRequestId: id },
        include: {
            actionBy: { select: { id: true, name: true, email: true } },
        },
        orderBy: { actionAt: 'desc' },
    });

    return history.map(h => ({
        id: h.id,
        status: h.status,
        progressPercent: h.progressPercent,
        remarks: h.remarks,
        mediaUrls: h.mediaUrls || [],
        voiceNoteUrl: h.voiceNoteUrl,
        actionAt: h.actionAt,
        actionById: h.actionById,
        actionByName: h.actionBy?.name || null,
    }));
}

/**
 * Create Project Jobsheet / Work Request with Work Groups & Items assigned to User
 */
async function createProjectJobsheet(payload) {
    const {
        companyId,
        clientId,
        assignedToUserId,
        targetCompletionDate,
        remarks,
        items,
        createdById,
    } = payload;

    if (!companyId) {
        throw AppError.badRequest('Project (companyId) is required');
    }

    if (!Array.isArray(items) || items.length === 0) {
        if (payload.workGroupId) {
            return createWorkRequest(payload);
        }
        throw AppError.badRequest('At least one work group / item is required in items array');
    }

    const createdRequests = [];

    for (const item of items) {
        const reqPayload = {
            companyId,
            clientId,
            workGroupId: item.workGroupId || payload.workGroupId || null,
            workSubGroupId: item.workSubGroupId || payload.workSubGroupId || null,
            workItemId: item.workItemId || null,
            assignedToUserId: item.assignedToUserId || assignedToUserId || null,
            targetCompletionDate: item.targetCompletionDate || targetCompletionDate || null,
            remarks: item.remarks || remarks || null,
            createdById,
        };

        const created = await createWorkRequest(reqPayload);
        createdRequests.push(created);
    }

    return {
        message: 'Project jobsheet created and assigned successfully',
        data: createdRequests,
    };
}

/**
 * 4.2 Dashboard: List of work projects assigned to current user with work group counts
 */
async function getDashboardProjects(user, queryParams = {}) {
    const userId = user?.id;
    const userRole = user?.role;
    const clientId = userRole !== 'Super Admin' ? user?.clientId : (queryParams.clientId ? parseInt(queryParams.clientId, 10) : undefined);
    const companyId = queryParams.companyId;

    const where = {};
    if (userRole !== 'Super Admin' && userId) {
        where.assignedToUserId = userId;
    }
    if (clientId) {
        where.clientId = clientId;
    }
    if (companyId) {
        where.companyId = companyId;
    }

    let workRequests = await prisma.oPS_Work_Request.findMany({
        where,
        include: {
            company: {
                select: {
                    id: true,
                    name: true,
                    code: true,
                    city: { select: { id: true, name: true } },
                    client: { select: { id: true, name: true, displayName: true } },
                },
            },
            workGroup: {
                include: { itemWorkGroup: true },
            },
        },
        orderBy: { createdAt: 'desc' },
    });

    if (workRequests.length === 0 && (userRole === 'Super Admin' || userRole === 'Admin')) {
        const fallbackWhere = {};
        if (clientId) fallbackWhere.clientId = clientId;
        if (companyId) fallbackWhere.companyId = companyId;

        workRequests = await prisma.oPS_Work_Request.findMany({
            where: fallbackWhere,
            include: {
                company: {
                    select: {
                        id: true,
                        name: true,
                        code: true,
                        city: { select: { id: true, name: true } },
                        client: { select: { id: true, name: true, displayName: true } },
                    },
                },
                workGroup: {
                    include: { itemWorkGroup: true },
                },
            },
            orderBy: { createdAt: 'desc' },
        });
    }

    const projectMap = new Map();

    for (const req of workRequests) {
        const pId = req.companyId || req.company?.id || 'unassigned-project';
        const pName = req.company?.name || 'General Project';
        const cName = req.company?.client?.displayName || req.company?.client?.name || 'Client N/A';

        if (!projectMap.has(pId)) {
            projectMap.set(pId, {
                projectId: pId,
                projectName: pName,
                clientName: cName,
                workGroupSet: new Set(),
            });
        }

        const wgId = req.workGroupId;
        if (wgId) {
            projectMap.get(pId).workGroupSet.add(wgId);
        }
    }

    if (projectMap.size === 0 && (userRole === 'Super Admin' || userRole === 'Admin')) {
        const companies = await prisma.mST_ADM_Company.findMany({
            where: clientId ? { clientId } : {},
            include: {
                client: { select: { name: true, displayName: true } },
                itemWorkGroups: { select: { id: true } },
            },
            take: 10,
        });

        for (const comp of companies) {
            projectMap.set(comp.id, {
                projectId: comp.id,
                projectName: comp.name,
                clientName: comp.client?.displayName || comp.client?.name || 'Client N/A',
                workGroupSet: new Set(comp.itemWorkGroups.map(w => w.id)),
            });
        }
    }

    const projectsList = Array.from(projectMap.values()).map(p => ({
        projectId: p.projectId,
        projectName: p.projectName,
        clientName: p.clientName,
        assignedWorkGroupCount: p.workGroupSet.size,
    }));

    return {
        message: 'Dashboard work projects retrieved successfully',
        data: projectsList,
    };
}

/**
 * 4.3 Work Group Assigned Display: Client Name, Project Name, City, Start Date & Work Groups
 */
async function getProjectWorkGroups(projectId, user, queryParams = {}) {
    const userId = user?.id;
    const userRole = user?.role;

    const where = {};
    if (projectId && projectId !== 'unassigned-project') {
        where.companyId = projectId;
    } else if (projectId === 'unassigned-project') {
        where.companyId = null;
    }

    if (userRole !== 'Super Admin' && userId) {
        where.assignedToUserId = userId;
    }

    let workRequests = await prisma.oPS_Work_Request.findMany({
        where,
        include: {
            company: {
                select: {
                    id: true,
                    name: true,
                    createdAt: true,
                    city: { select: { id: true, name: true } },
                    client: { select: { id: true, name: true, displayName: true } },
                },
            },
            workGroup: {
                include: { itemWorkGroup: true },
            },
            workItem: {
                select: { id: true, itemName: true, itemCode: true },
            },
        },
        orderBy: { createdAt: 'asc' },
    });

    if (workRequests.length === 0 && (userRole === 'Super Admin' || userRole === 'Admin') && projectId && projectId !== 'unassigned-project') {
        workRequests = await prisma.oPS_Work_Request.findMany({
            where: { companyId: projectId },
            include: {
                company: {
                    select: {
                        id: true,
                        name: true,
                        createdAt: true,
                        city: { select: { id: true, name: true } },
                        client: { select: { id: true, name: true, displayName: true } },
                    },
                },
                workGroup: {
                    include: { itemWorkGroup: true },
                },
                workItem: {
                    select: { id: true, itemName: true, itemCode: true },
                },
            },
            orderBy: { createdAt: 'asc' },
        });
    }

    let clientName = 'Client N/A';
    let projectName = 'Project N/A';
    let city = 'City N/A';
    let startDate = null;

    if (workRequests.length > 0) {
        const firstReq = workRequests[0];
        clientName = firstReq.company?.client?.displayName || firstReq.company?.client?.name || 'Client N/A';
        projectName = firstReq.company?.name || 'General Project';
        city = firstReq.company?.city?.name || 'City N/A';
        startDate = firstReq.company?.createdAt || firstReq.createdAt;
    } else if (projectId && projectId !== 'unassigned-project') {
        const company = await prisma.mST_ADM_Company.findUnique({
            where: { id: projectId },
            include: {
                city: { select: { name: true } },
                client: { select: { name: true, displayName: true } },
            },
        });
        if (company) {
            clientName = company.client?.displayName || company.client?.name || 'Client N/A';
            projectName = company.name;
            city = company.city?.name || 'City N/A';
            startDate = company.createdAt;
        }
    }

    const workGroupMap = new Map();

    for (const req of workRequests) {
        const wgId = req.workGroupId || 'unassigned-workgroup';
        const wgName = req.workGroup?.itemWorkGroupName || req.workGroup?.itemWorkGroup?.codeValue || req.workGroup?.itemWorkGroup?.codeName || 'General Workgroup';

        if (!workGroupMap.has(wgId)) {
            workGroupMap.set(wgId, {
                workGroupId: wgId,
                workGroupName: wgName,
                workItemMap: new Map(),
            });
        }

        const itemKey = req.workItemId || req.id;
        const itemObj = {
            id: req.id,
            workItemId: req.workItemId || req.id,
            workItemName: req.workItem?.itemName || req.workItem?.description || req.remarks || 'Work Item',
            workItemCode: req.workItem?.itemCode || null,
            workSubGroupId: req.workSubGroupId || null,
            status: req.status || 'PENDING',
            progressPercent: req.progressPercent || 0.0,
            targetCompletionDate: req.targetCompletionDate || null,
            remarks: req.remarks || null,
        };

        workGroupMap.get(wgId).workItemMap.set(itemKey, itemObj);
    }

    if (workGroupMap.size === 0 && projectId && projectId !== 'unassigned-project') {
        const skillMappings = await prisma.mST_FLT_Work_Item_Skill_Mapping_Header.findMany({
            where: { companyId: projectId, deleted: false },
            include: {
                workGroup: { include: { itemWorkGroup: true } },
                maintenanceWorkItems: {
                    where: { deleted: false },
                    include: { workItem: true },
                },
            },
        });

        for (const sm of skillMappings) {
            const wgId = sm.workGroupId;
            const wgName = sm.workGroup?.itemWorkGroupName || sm.workGroup?.itemWorkGroup?.codeValue || sm.workGroup?.itemWorkGroup?.codeName || 'General Workgroup';

            if (!workGroupMap.has(wgId)) {
                workGroupMap.set(wgId, {
                    workGroupId: wgId,
                    workGroupName: wgName,
                    workItemMap: new Map(),
                });
            }

            for (const item of (sm.maintenanceWorkItems || [])) {
                const itemObj = {
                    id: item.id,
                    workItemId: item.workItemId,
                    workItemName: item.workItem?.itemName || item.workItemDescription || 'Work Item',
                    workItemCode: item.workItem?.itemCode || null,
                    workSubGroupId: item.workSubGroupId || null,
                    status: 'PENDING',
                    progressPercent: 0.0,
                    targetCompletionDate: null,
                    remarks: null,
                };
                workGroupMap.get(wgId).workItemMap.set(item.id, itemObj);
            }
        }
    }

    const workGroupsList = Array.from(workGroupMap.values()).map(wg => {
        const items = Array.from(wg.workItemMap.values());
        return {
            workGroupId: wg.workGroupId,
            workGroupName: wg.workGroupName,
            assignedWorkItemCount: items.length,
            workItems: items,
        };
    });

    return {
        message: 'Work group assigned details retrieved successfully',
        data: {
            clientName,
            projectName,
            city,
            startDate,
            workGroups: workGroupsList,
        },
    };
}

module.exports = {
    createWorkRequest,
    createProjectJobsheet,
    updateWorkRequest,
    updateWorkRequestStatus,
    startWorkRequest,
    completeWorkRequest,
    holdWorkRequest,
    resumeWorkRequest,
    addPhotoVideo,
    addVoiceNote,
    getWorkRequests,
    getWorkRequestById,
    getWorkRequestHistory,
    getDashboardProjects,
    getProjectWorkGroups,
};

