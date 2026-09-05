const prisma = require('../../../shared/prisma/prisma');
const AppError = require('../../../shared/errors/AppError');

/**
 * Generate sequential Project Number (e.g. PRJ-20260905-0001)
 */
async function generateProjectNumber(offset = 0) {
    if (!prisma.oPS_Project_Header) {
        throw AppError.internal("Prisma model 'oPS_Project_Header' is not initialized. Please stop server, run 'npx prisma generate', and restart backend.");
    }
    const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const prefix = `PRJ-${todayStr}-`;
    const lastProject = await prisma.oPS_Project_Header.findFirst({
        where: { projectNumber: { startsWith: prefix } },
        orderBy: { projectNumber: 'desc' },
        select: { projectNumber: true },
    });

    let lastSeq = 0;
    if (lastProject && lastProject.projectNumber) {
        const parts = lastProject.projectNumber.split('-');
        const parsed = parseInt(parts[parts.length - 1], 10);
        if (!isNaN(parsed)) lastSeq = parsed;
    }

    const nextSeq = String(lastSeq + 1 + offset).padStart(4, '0');
    return `${prefix}${nextSeq}`;
}

/**
 * Generate sequential Request Number for Work Item (e.g. WR-20260905-0001)
 */
async function generateRequestNumber(offset = 0) {
    if (!prisma.oPS_WorkItem_Against_Project) {
        throw AppError.internal("Prisma model 'oPS_WorkItem_Against_Project' is not initialized. Please stop server, run 'npx prisma generate', and restart backend.");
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

    const nextSeq = String(lastSeq + 1 + offset).padStart(4, '0');
    return `${prefix}${nextSeq}`;
}

/**
 * Format Project Header record
 */
function formatProjectHeader(project) {
    if (!project) return null;
    return {
        id: project.id,
        projectNumber: project.projectNumber,
        projectName: project.projectName,
        companyId: project.companyId,
        companyName: project.company?.companyName || project.company?.name || null,
        company: project.company || null,
        clientId: project.clientId,
        clientName: project.company?.client?.displayName || project.company?.client?.name || null,
        cityId: project.cityId,
        cityName: project.city?.name || project.city?.cityName || null,
        city: project.city || null,
        startDate: project.startDate,
        targetCompletionDate: project.targetCompletionDate,
        status: project.status,
        remarks: project.remarks,
        createdById: project.createdById,
        createdByUserName: project.createdBy?.name || null,
        createdBy: project.createdBy || null,
        createdAt: project.createdAt,
        updatedAt: project.updatedAt,
        ...(project.workItemProjects ? {
            workItemProjects: project.workItemProjects.map(item => ({
                id: item.id,
                requestNumber: item.requestNumber,
                projectId: item.projectId,
                clientId: item.clientId,
                workGroupId: item.workGroupId,
                workGroup: item.workGroup || null,
                workGroupName: item.workGroup?.itemWorkGroupName || item.workGroup?.itemWorkGroup?.codeValue || item.workGroup?.name || null,
                workSubGroupId: item.workSubGroupId,
                workSubGroup: item.workSubGroup || null,
                workSubGroupName: item.workSubGroup?.itemWorkSubGroupName || item.workSubGroup?.itemWorkSubGroup?.codeValue || item.workSubGroup?.name || null,
                workItemId: item.workItemId,
                workItem: item.workItem || null,
                workItemName: item.workItem?.itemName || item.workItem?.name || null,
                targetCompletionDate: item.targetCompletionDate,
                status: item.status,
                progressPercent: item.progressPercent,
                remarks: item.remarks,
                mediaUrls: item.mediaUrls || [],
                voiceNoteUrl: item.voiceNoteUrl,
                createdById: item.createdById,
                createdBy: item.createdBy || null,
                createdAt: item.createdAt,
                updatedAt: item.updatedAt,
                assignedUsers: (item.assignedUsers || []).map(au => ({
                    id: au.id,
                    workItemAgainstProjectId: au.workItemAgainstProjectId,
                    assignedToUserId: au.assignedToUserId,
                    assignedToUser: au.assignedToUser || null,
                    userId: au.assignedToUserId,
                    userName: au.assignedToUser?.name || null,
                    userEmail: au.assignedToUser?.email || null,
                    assignedById: au.assignedById,
                    assignedBy: au.assignedBy || null,
                    role: au.role,
                    status: au.status,
                    remarks: au.remarks,
                    assignedAt: au.assignedAt,
                    updatedAt: au.updatedAt,
                })),
                history: (item.history || []).map(h => ({
                    id: h.id,
                    workItemAgainstProjectId: h.workItemAgainstProjectId,
                    actionType: h.actionType,
                    status: h.status,
                    progressPercent: h.progressPercent,
                    remarks: h.remarks,
                    mediaUrls: h.mediaUrls || [],
                    voiceNoteUrl: h.voiceNoteUrl,
                    actionById: h.actionById,
                    actionBy: h.actionBy || null,
                    actionByName: h.actionBy?.name || null,
                    actionAt: h.actionAt,
                })),
            })),
            workItems: project.workItemProjects.map(item => ({
                id: item.id,
                requestNumber: item.requestNumber,
                workGroupId: item.workGroupId,
                workGroup: item.workGroup || null,
                workGroupName: item.workGroup?.itemWorkGroupName || item.workGroup?.itemWorkGroup?.codeValue || item.workGroup?.name || null,
                workSubGroupId: item.workSubGroupId,
                workSubGroup: item.workSubGroup || null,
                workSubGroupName: item.workSubGroup?.itemWorkSubGroupName || item.workSubGroup?.itemWorkSubGroup?.codeValue || item.workSubGroup?.name || null,
                workItemId: item.workItemId,
                workItem: item.workItem || null,
                workItemName: item.workItem?.itemName || item.workItem?.name || null,
                targetCompletionDate: item.targetCompletionDate,
                status: item.status,
                progressPercent: item.progressPercent,
                remarks: item.remarks,
                mediaUrls: item.mediaUrls || [],
                voiceNoteUrl: item.voiceNoteUrl,
                assignedUsers: (item.assignedUsers || []).map(au => ({
                    id: au.id,
                    assignedToUserId: au.assignedToUserId,
                    assignedToUser: au.assignedToUser || null,
                    userId: au.assignedToUserId,
                    userName: au.assignedToUser?.name || null,
                    userEmail: au.assignedToUser?.email || null,
                    role: au.role,
                    status: au.status,
                    assignedAt: au.assignedAt,
                })),
                history: (item.history || []).map(h => ({
                    id: h.id,
                    actionType: h.actionType,
                    status: h.status,
                    progressPercent: h.progressPercent,
                    remarks: h.remarks,
                    mediaUrls: h.mediaUrls || [],
                    voiceNoteUrl: h.voiceNoteUrl,
                    actionById: h.actionById,
                    actionBy: h.actionBy || null,
                    actionByName: h.actionBy?.name || null,
                    actionAt: h.actionAt,
                })),
            })),
        } : {}),
    };
}

/**
 * 1. Create Project Header
 */
async function createProject(payload) {
    const {
        projectName,
        companyId,
        cityId,
        clientId,
        startDate,
        targetCompletionDate,
        status,
        remarks,
        createdById,
    } = payload;

    const workItemsArray = payload.workItemProjects || payload.items || payload.workItems || [];

    const projectNumber = await generateProjectNumber();

    const company = await prisma.mST_ADM_Company.findUnique({ where: { id: companyId }, select: { clientId: true } });
    const resolvedClientId = company?.clientId || clientId || 1000;

    const project = await prisma.oPS_Project_Header.create({
        data: {
            projectNumber,
            projectName,
            companyId,
            cityId,
            clientId: resolvedClientId,
            startDate: startDate ? new Date(startDate) : new Date(),
            targetCompletionDate: targetCompletionDate ? new Date(targetCompletionDate) : null,
            status: status || 'PENDING',
            remarks: remarks || null,
            createdById,
        },
        include: {
            company: { include: { client: true } },
            city: true,
            createdBy: { select: { id: true, name: true, email: true } },
        },
    });

    if (Array.isArray(workItemsArray) && workItemsArray.length > 0) {
        for (let i = 0; i < workItemsArray.length; i++) {
            const item = workItemsArray[i];
            if (!item || typeof item !== 'object') continue;
            await addWorkItemToProject({
                projectId: project.id,
                clientId: resolvedClientId,
                createdById,
                ...item,
            }, i);
        }
    }

    return getProjectById(project.id);
}

/**
 * 2. Update Project Header
 */
async function updateProject(id, payload) {
    const existing = await prisma.oPS_Project_Header.findUnique({ where: { id } });
    if (!existing) {
        throw AppError.notFound('Project Header not found');
    }

    const { projectName, companyId, cityId, startDate, targetCompletionDate, status, remarks } = payload;
    const updateData = {};
    if (projectName !== undefined) updateData.projectName = projectName;
    if (companyId !== undefined) updateData.companyId = companyId;
    if (cityId !== undefined) updateData.cityId = cityId;
    if (startDate !== undefined) updateData.startDate = startDate ? new Date(startDate) : null;
    if (targetCompletionDate !== undefined) updateData.targetCompletionDate = targetCompletionDate ? new Date(targetCompletionDate) : null;
    if (status !== undefined) updateData.status = status;
    if (remarks !== undefined) updateData.remarks = remarks;

    await prisma.oPS_Project_Header.update({
        where: { id },
        data: updateData,
    });

    return getProjectById(id);
}

/**
 * 3. Delete Project Header
 */
async function deleteProject(id) {
    const existing = await prisma.oPS_Project_Header.findUnique({ where: { id } });
    if (!existing) {
        throw AppError.notFound('Project Header not found');
    }
    await prisma.oPS_Project_Header.delete({ where: { id } });
    return { message: 'Project Header deleted successfully' };
}

/**
 * 4. Get Project Header by ID
 */
function sanitizeProjectSelect(selectObj) {
    if (!selectObj || typeof selectObj !== 'object') return null;

    const rootFields = {
        id: true,
        projectNumber: true,
        projectName: true,
        companyId: true,
        cityId: true,
        clientId: true,
        startDate: true,
        targetCompletionDate: true,
        status: true,
        remarks: true,
        createdById: true,
        createdAt: true,
        updatedAt: true,
    };

    const prismaSelect = { ...rootFields };

    if (selectObj.company) {
        if (selectObj.company === true) {
            prismaSelect.company = { include: { client: true } };
        } else if (selectObj.company.select) {
            const cSel = selectObj.company.select;
            prismaSelect.company = {
                select: {
                    id: true,
                    name: true,
                    nameCode: true,
                    companyCode: true,
                    client: true,
                    ...(cSel.nameCode ? { name: true, nameCode: true } : {}),
                    ...(cSel.name ? { name: true } : {}),
                    ...(cSel.id ? { id: true } : {}),
                },
            };
        } else {
            prismaSelect.company = selectObj.company;
        }
    }

    if (selectObj.city) {
        if (selectObj.city === true) {
            prismaSelect.city = true;
        } else if (selectObj.city.select) {
            const citySel = selectObj.city.select;
            prismaSelect.city = {
                select: {
                    id: true,
                    name: true,
                    cityCode: true,
                    ...(citySel.nameCode ? { name: true, cityCode: true } : {}),
                    ...(citySel.name ? { name: true } : {}),
                },
            };
        } else {
            prismaSelect.city = selectObj.city;
        }
    }

    if (selectObj.workItemProjects) {
        if (selectObj.workItemProjects === true) {
            prismaSelect.workItemProjects = {
                include: {
                    workGroup: { include: { itemWorkGroup: true } },
                    workSubGroup: { include: { itemWorkSubGroup: true } },
                    workItem: true,
                    assignedUsers: {
                        include: { assignedToUser: { select: { id: true, name: true, email: true, mobile: true } } },
                    },
                    history: { include: { actionBy: { select: { id: true, name: true } } } },
                },
            };
        } else if (selectObj.workItemProjects.select) {
            const itemSel = selectObj.workItemProjects.select;
            prismaSelect.workItemProjects = {
                select: {
                    id: true,
                    requestNumber: true,
                    projectId: true,
                    clientId: true,
                    workGroupId: true,
                    workSubGroupId: true,
                    workItemId: true,
                    targetCompletionDate: true,
                    status: true,
                    progressPercent: true,
                    remarks: true,
                    mediaUrls: true,
                    voiceNoteUrl: true,
                    createdById: true,
                    createdAt: true,
                    updatedAt: true,
                    ...(itemSel.workGroup ? {
                        workGroup: {
                            include: { itemWorkGroup: true },
                        },
                    } : {}),
                    ...(itemSel.workSubGroup ? {
                        workSubGroup: {
                            include: { itemWorkSubGroup: true },
                        },
                    } : {}),
                    ...(itemSel.workItem ? {
                        workItem: true,
                    } : {}),
                    ...(itemSel.assignedUsers ? {
                        assignedUsers: {
                            include: { assignedToUser: { select: { id: true, name: true, email: true, mobile: true } } },
                        },
                    } : {}),
                    ...(itemSel.history ? {
                        history: { include: { actionBy: { select: { id: true, name: true } } } },
                    } : {}),
                },
            };
        } else {
            prismaSelect.workItemProjects = selectObj.workItemProjects;
        }
    }

    return prismaSelect;
}

function buildPrismaQueryOptions(payload = {}) {
    const defaultInclude = {
        company: { include: { client: true } },
        city: true,
        createdBy: { select: { id: true, name: true, email: true } },
        workItemProjects: {
            include: {
                workGroup: { include: { itemWorkGroup: true } },
                workSubGroup: { include: { itemWorkSubGroup: true } },
                workItem: true,
                assignedUsers: {
                    include: {
                        assignedToUser: { select: { id: true, name: true, email: true, mobile: true } },
                    },
                },
                history: {
                    include: { actionBy: { select: { id: true, name: true } } },
                    orderBy: { actionAt: 'desc' },
                },
            },
        },
    };

    if (payload.select && typeof payload.select === 'object' && Object.keys(payload.select).length > 0) {
        return {
            select: sanitizeProjectSelect(payload.select),
        };
    }

    if (payload.include && typeof payload.include === 'object' && Object.keys(payload.include).length > 0) {
        return {
            include: payload.include,
        };
    }

    return {
        include: defaultInclude,
    };
}

/**
 * 4. Get Project Header by ID
 */
async function getProjectById(id, payload = {}) {
    const targetId = id || payload.id;
    if (!targetId) {
        throw AppError.badRequest('Project Header ID is required');
    }

    const queryOptions = buildPrismaQueryOptions(payload);

    const project = await prisma.oPS_Project_Header.findUnique({
        where: { id: targetId },
        ...queryOptions,
    });

    if (!project) {
        throw AppError.notFound('Project Header not found');
    }

    const formatted = formatProjectHeader(project);

    return {
        message: 'Data Get Successfully',
        data: {
            data: formatted,
            ...formatted,
        },
    };
}

/**
 * 5. Search / List Projects
 */
async function searchProjects(payload = {}, user = {}) {
    const { page = 1, limit = 10, search = '', companyId, status } = payload;
    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.max(1, parseInt(limit, 10));
    const skip = (pageNum - 1) * limitNum;

    const where = {};
    if (user.role !== 'Super Admin' && user.clientId) {
        where.clientId = Array.isArray(user.clientId) ? { in: user.clientId } : user.clientId;
    }

    if (companyId !== undefined && companyId !== null) {
        if (Array.isArray(companyId)) {
            const validIds = companyId.map(id => (id ? String(id).trim() : '')).filter(Boolean);
            if (validIds.length > 0) {
                where.companyId = { in: validIds };
            }
        } else if (companyId) {
            where.companyId = String(companyId).trim();
        }
    }

    if (status) where.status = status;
    if (search) {
        where.OR = [
            { projectName: { contains: search, mode: 'insensitive' } },
            { projectNumber: { contains: search, mode: 'insensitive' } },
            { remarks: { contains: search, mode: 'insensitive' } },
        ];
    }

    const queryOptions = buildPrismaQueryOptions(payload);

    const [total, items] = await Promise.all([
        prisma.oPS_Project_Header.count({ where }),
        prisma.oPS_Project_Header.findMany({
            where,
            ...queryOptions,
            skip,
            take: limitNum,
            orderBy: { createdAt: 'desc' },
        }),
    ]);

    return {
        message: 'Data loaded',
        data: {
            data: items.map(formatProjectHeader),
            totalRecords: total,
            totalPages: Math.ceil(total / limitNum),
            currentPage: pageNum,
        },
    };
}

/**
 * 6. Add Work Item under Project Header
 */
async function addWorkItemToProject(payload, sequenceOffset = 0) {
    const {
        projectId,
        workGroupId,
        workSubGroupId,
        workItemId,
        targetCompletionDate,
        remarks,
        createdById,
        clientId,
        assignedUserIds,
    } = payload;

    const project = await prisma.oPS_Project_Header.findUnique({ where: { id: projectId } });
    if (!project) {
        throw AppError.notFound('Project Header not found');
    }

    const requestNumber = await generateRequestNumber(sequenceOffset);
    const resolvedClientId = clientId || project.clientId || 1000;

    const workItemRecord = await prisma.oPS_WorkItem_Against_Project.create({
        data: {
            requestNumber,
            projectId,
            clientId: resolvedClientId,
            workGroupId,
            workSubGroupId,
            workItemId,
            targetCompletionDate: targetCompletionDate ? new Date(targetCompletionDate) : null,
            status: 'PENDING',
            progressPercent: 0.0,
            remarks: remarks || null,
            createdById,
            history: {
                create: {
                    actionType: 'CREATE',
                    status: 'PENDING',
                    progressPercent: 0.0,
                    remarks: remarks || 'Work item added to project',
                    actionById: createdById,
                },
            },
        },
    });

    const userIdsToAssign = Array.isArray(assignedUserIds)
        ? assignedUserIds.filter(Boolean)
        : (typeof assignedUserIds === 'string' && assignedUserIds.trim() ? [assignedUserIds.trim()] : []);

    if (userIdsToAssign.length > 0) {
        await assignUsersToWorkItem(workItemRecord.id, userIdsToAssign, createdById);
    }

    return workItemRecord;
}

/**
 * 7. Assign / Multi-Assign Users to Work Item
 */
async function assignUsersToWorkItem(workItemId, assignedUserIds = [], assignedById = null) {
    const workItem = await prisma.oPS_WorkItem_Against_Project.findUnique({ where: { id: workItemId } });
    if (!workItem) {
        throw AppError.notFound('Work Item not found');
    }

    const userIds = Array.isArray(assignedUserIds) ? assignedUserIds : [assignedUserIds];

    for (const userId of userIds) {
        if (!userId) continue;
        await prisma.oPS_Assigned_User_Against_WorkItem.create({
            data: {
                workItemAgainstProjectId: workItemId,
                assignedToUserId: userId,
                assignedById: assignedById || null,
                role: 'TECHNICIAN',
                status: 'ASSIGNED',
            },
        });
    }

    return { message: 'Users assigned to work item successfully' };
}

/**
 * 8. Actions: Start, Hold, Resume, Complete Work Item
 */
async function updateWorkItemStatus(workItemId, payload) {
    const { actionType, status, progressPercent, remarks, mediaUrls, voiceNoteUrl, actionById } = payload;

    const existing = await prisma.oPS_WorkItem_Against_Project.findUnique({ where: { id: workItemId } });
    if (!existing) {
        throw AppError.notFound('Work Item not found');
    }

    const newProgress = progressPercent !== undefined ? parseFloat(progressPercent) : existing.progressPercent;

    const updated = await prisma.oPS_WorkItem_Against_Project.update({
        where: { id: workItemId },
        data: {
            status,
            progressPercent: newProgress,
            ...(remarks ? { remarks } : {}),
            ...(mediaUrls ? { mediaUrls } : {}),
            ...(voiceNoteUrl ? { voiceNoteUrl } : {}),
            history: {
                create: {
                    actionType: actionType || 'UPDATE',
                    status,
                    progressPercent: newProgress,
                    remarks: remarks || `Work item status changed to ${status}`,
                    mediaUrls: mediaUrls || existing.mediaUrls,
                    voiceNoteUrl: voiceNoteUrl || existing.voiceNoteUrl,
                    actionById: actionById || null,
                },
            },
        },
    });

    return updated;
}

async function startWorkItem(id, payload) {
    return updateWorkItemStatus(id, { ...payload, actionType: 'START', status: 'STARTED' });
}

async function holdWorkItem(id, payload) {
    return updateWorkItemStatus(id, { ...payload, actionType: 'HOLD', status: 'HOLD' });
}

async function resumeWorkItem(id, payload) {
    return updateWorkItemStatus(id, { ...payload, actionType: 'RESUME', status: 'STARTED' });
}

async function completeWorkItem(id, payload) {
    return updateWorkItemStatus(id, { ...payload, actionType: 'COMPLETE', status: 'COMPLETED', progressPercent: 100.0 });
}

/**
 * 9. View Work Item History Timeline
 */
async function getWorkItemHistory(workItemId) {
    const existing = await prisma.oPS_WorkItem_Against_Project.findUnique({ where: { id: workItemId } });
    if (!existing) {
        throw AppError.notFound('Work Item not found');
    }

    const history = await prisma.oPS_WorkItem_History_Against_Project.findMany({
        where: { workItemAgainstProjectId: workItemId },
        include: {
            actionBy: { select: { id: true, name: true, email: true } },
        },
        orderBy: { actionAt: 'desc' },
    });

    return history.map(h => ({
        id: h.id,
        actionType: h.actionType,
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
 * 4.2 Dashboard: List of work projects assigned to current user
 */
async function getDashboardProjects(user, queryParams = {}) {
    const userId = user?.id;
    const userRole = user?.role;
    const clientId = userRole !== 'Super Admin' ? user?.clientId : (queryParams.clientId ? parseInt(queryParams.clientId, 10) : undefined);

    const where = {};
    if (clientId) where.clientId = clientId;

    let projects = await prisma.oPS_Project_Header.findMany({
        where,
        include: {
            company: { include: { client: true } },
            city: true,
            workItemProjects: {
                include: {
                    assignedUsers: { select: { assignedToUserId: true } },
                },
            },
        },
        orderBy: { createdAt: 'desc' },
    });

    const result = projects.map(p => {
        const assignedWorkGroups = new Set();
        (p.workItemProjects || []).forEach(item => {
            const isAssigned = userRole === 'Super Admin' || userRole === 'Admin' || (item.assignedUsers || []).some(au => au.assignedToUserId === userId);
            if (isAssigned && item.workGroupId) {
                assignedWorkGroups.add(item.workGroupId);
            }
        });

        return {
            projectId: p.id,
            projectNumber: p.projectNumber,
            projectName: p.projectName,
            clientName: p.company?.client?.displayName || p.company?.client?.name || 'Client N/A',
            cityName: p.city?.name || 'City N/A',
            assignedWorkGroupCount: assignedWorkGroups.size,
        };
    });

    return {
        message: 'Dashboard projects retrieved successfully',
        data: result,
    };
}

/**
 * 4.3 Work Group Assigned Display: Header Info & Work Groups
 */
async function getProjectWorkGroups(projectId, user, queryParams = {}) {
    const userId = user?.id;
    const userRole = user?.role;

    const project = await prisma.oPS_Project_Header.findUnique({
        where: { id: projectId },
        include: {
            company: { include: { client: true } },
            city: true,
            workItemProjects: {
                include: {
                    workGroup: { include: { itemWorkGroup: true } },
                    workSubGroup: { include: { itemWorkSubGroup: true } },
                    workItem: true,
                    assignedUsers: {
                        include: { assignedToUser: { select: { id: true, name: true, email: true } } },
                    },
                },
            },
        },
    });

    if (!project) {
        throw AppError.notFound('Project Header not found');
    }

    const workGroupMap = new Map();

    (project.workItemProjects || []).forEach(item => {
        const isAssigned = userRole === 'Super Admin' || userRole === 'Admin' || (item.assignedUsers || []).some(au => au.assignedToUserId === userId);
        if (!isAssigned) return;

        const wgId = item.workGroupId || 'unassigned';
        const wgName = item.workGroup?.itemWorkGroupName || item.workGroup?.itemWorkGroup?.codeValue || 'General Work Group';

        if (!workGroupMap.has(wgId)) {
            workGroupMap.set(wgId, {
                workGroupId: wgId,
                workGroupName: wgName,
                workItems: [],
            });
        }

        workGroupMap.get(wgId).workItems.push({
            id: item.id,
            requestNumber: item.requestNumber,
            workItemId: item.workItemId,
            workItemName: item.workItem?.itemName || 'Work Item',
            status: item.status,
            progressPercent: item.progressPercent,
            targetCompletionDate: item.targetCompletionDate,
            remarks: item.remarks,
            assignedUsers: (item.assignedUsers || []).map(au => au.assignedToUser?.name).filter(Boolean),
        });
    });

    const workGroupsList = Array.from(workGroupMap.values()).map(wg => ({
        workGroupId: wg.workGroupId,
        workGroupName: wg.workGroupName,
        assignedWorkItemCount: wg.workItems.length,
        workItems: wg.workItems,
    }));

    return {
        message: 'Project work groups retrieved successfully',
        data: {
            clientName: project.company?.client?.displayName || project.company?.client?.name || 'Client N/A',
            projectName: project.projectName,
            city: project.city?.name || 'City N/A',
            startDate: project.startDate,
            workGroups: workGroupsList,
        },
    };
}

module.exports = {
    createProject,
    updateProject,
    deleteProject,
    getProjectById,
    searchProjects,
    addWorkItemToProject,
    assignUsersToWorkItem,
    startWorkItem,
    holdWorkItem,
    resumeWorkItem,
    completeWorkItem,
    getWorkItemHistory,
    getDashboardProjects,
    getProjectWorkGroups,
};
