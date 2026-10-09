const prisma = require('../../../shared/prisma/prisma');
const AppError = require('../../../shared/errors/AppError');

/**
 * Safe Prisma model accessor to handle Prisma Client generation variations
 */
function getIncidentModel() {
    const model = prisma.oPS_Incident || prisma.OPS_Incident || prisma.ops_Incident;
    if (!model) {
        throw AppError.internalServerError('Prisma model OPS_Incident is not initialized. Please run `npx prisma generate` on the server.');
    }
    return model;
}

function getIncidentHistoryModel() {
    const model = prisma.oPS_Incident_History || prisma.OPS_Incident_History || prisma.ops_Incident_History;
    if (!model) {
        throw AppError.internalServerError('Prisma model OPS_Incident_History is not initialized. Please run `npx prisma generate` on the server.');
    }
    return model;
}

/**
 * Format Incident record into clean, refined output
 */
function formatIncident(inc) {
    if (!inc) return null;
    const incidentTypeName = inc.incidentType?.incidentTypeName || inc.incidentType?.description || null;
    const incidentSubTypeName = inc.incidentSubType?.incidentSubTypeName || inc.incidentSubType?.description || null;
    const displayIncidentName = inc.displayIncident || inc.title || null;

    return {
        id: inc.id,
        incidentNumber: inc.incidentNumber,
        incidentTypeId: inc.incidentTypeId,
        incidentTypeName: incidentTypeName,
        incidentSubTypeId: inc.incidentSubTypeId,
        incidentSubTypeName: incidentSubTypeName,
        displayIncident: displayIncidentName,
        title: displayIncidentName,
        description: inc.description,
        status: inc.status,
        reportedById: inc.reportedById,
        reportedByName: inc.reportedBy?.name || null,
        reportedByEmail: inc.reportedBy?.email || null,
        assignedToId: inc.assignedToId,
        assignedToName: inc.assignedTo?.name || null,
        assignedToEmail: inc.assignedTo?.email || null,
        remarks: inc.remarks,
        mediaUrls: inc.mediaUrls || [],
        voiceNoteUrl: inc.voiceNoteUrl,
        createdAt: inc.createdAt,
        updatedAt: inc.updatedAt || inc.createdAt,
        ...(inc.history ? {
            history: inc.history.map(h => ({
                id: h.id,
                status: h.status,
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
 * Generate sequential Incident Number (e.g. INC-20260821-0001)
 */
async function generateIncidentNumber() {
    const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const prefix = `INC-${todayStr}-`;
    const count = await getIncidentModel().count({
        where: {
            incidentNumber: {
                startsWith: prefix,
            },
        },
    });
    const nextSeq = String(count + 1).padStart(4, '0');
    return `${prefix}${nextSeq}`;
}

/**
 * 3.7 & 4.3 Create / Report Incident
 * Default status: PENDING
 */
async function createIncident(payload) {
    const {
        incidentTypeId,
        incidentSubTypeId,
        displayIncident,
        title,
        description,
        reportedById,
        assignedToId,
        remarks,
        mediaUrls,
        voiceNoteUrl,
        companyId,
        clientId,
    } = payload;

    const incidentTitle = displayIncident || title;
    if (!incidentTitle) {
        throw AppError.badRequest('displayIncident or title is required');
    }

    const incidentNumber = await generateIncidentNumber();

    const incident = await getIncidentModel().create({
        data: {
            incidentNumber,
            incidentTypeId: incidentTypeId || null,
            incidentSubTypeId: incidentSubTypeId || null,
            displayIncident: incidentTitle,
            title: incidentTitle,
            description: description || null,
            status: 'PENDING',
            reportedById: reportedById || null,
            assignedToId: assignedToId || null,
            remarks: remarks || null,
            mediaUrls: mediaUrls || null,
            voiceNoteUrl: voiceNoteUrl || null,
            companyId: companyId || null,
            clientId: clientId ? parseInt(clientId, 10) : null,
            history: {
                create: {
                    status: 'PENDING',
                    remarks: remarks || 'Incident reported',
                    mediaUrls: mediaUrls || null,
                    voiceNoteUrl: voiceNoteUrl || null,
                    actionById: reportedById || null,
                },
            },
        },
        include: {
            incidentType: true,
            incidentSubType: true,
            reportedBy: {
                select: { id: true, name: true, email: true, mobile: true },
            },
            assignedTo: {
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

    return formatIncident(incident);
}

/**
 * Edit Incident
 */
async function updateIncident(id, payload) {
    const existing = await getIncidentModel().findUnique({ where: { id } });
    if (!existing) {
        throw AppError.notFound('Incident not found');
    }

    const {
        displayIncident,
        title,
        description,
        incidentTypeId,
        incidentSubTypeId,
        assignedToId,
        remarks,
        mediaUrls,
        voiceNoteUrl,
        actionById,
    } = payload;

    const updateData = {};
    if (displayIncident !== undefined || title !== undefined) {
        const val = displayIncident || title;
        updateData.displayIncident = val;
        updateData.title = val;
    }
    if (description !== undefined) updateData.description = description;
    if (incidentTypeId !== undefined) updateData.incidentTypeId = incidentTypeId;
    if (incidentSubTypeId !== undefined) updateData.incidentSubTypeId = incidentSubTypeId;
    if (assignedToId !== undefined) updateData.assignedToId = assignedToId;
    if (remarks !== undefined) updateData.remarks = remarks;
    if (mediaUrls !== undefined) updateData.mediaUrls = mediaUrls;
    if (voiceNoteUrl !== undefined) updateData.voiceNoteUrl = voiceNoteUrl;

    const updated = await getIncidentModel().update({
        where: { id },
        data: {
            ...updateData,
            ...(remarks || mediaUrls || voiceNoteUrl
                ? {
                    history: {
                        create: {
                            status: existing.status,
                            remarks: remarks || 'Incident updated',
                            mediaUrls: mediaUrls || null,
                            voiceNoteUrl: voiceNoteUrl || null,
                            actionById: actionById || null,
                        },
                    },
                }
                : {}),
        },
        include: {
            incidentType: true,
            incidentSubType: true,
            reportedBy: {
                select: { id: true, name: true, email: true, mobile: true },
            },
            assignedTo: {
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

    return formatIncident(updated);
}

/**
 * 4.3 Action: Add Photo / Video / Voice Note to Incident
 */
async function addIncidentMedia(id, payload) {
    const existing = await getIncidentModel().findUnique({
        where: { id },
        select: { id: true, status: true, mediaUrls: true, voiceNoteUrl: true },
    });

    if (!existing) {
        throw AppError.notFound('Incident not found');
    }

    const { mediaUrls = [], voiceNoteUrl, remarks, actionById } = payload;

    const existingMedia = Array.isArray(existing.mediaUrls) ? existing.mediaUrls : [];
    const combinedMedia = [...existingMedia];
    const seenUrls = new Set(existingMedia.map(m => typeof m === 'string' ? m : (m?.url || m?.attachmentUrl)).filter(Boolean));
    for (const m of mediaUrls) {
        const u = typeof m === 'string' ? m : (m?.url || m?.attachmentUrl);
        if (u && !seenUrls.has(u)) {
            seenUrls.add(u);
            combinedMedia.push(m);
        }
    }

    const updated = await getIncidentModel().update({
        where: { id },
        data: {
            mediaUrls: combinedMedia.length > 0 ? combinedMedia : existing.mediaUrls,
            voiceNoteUrl: voiceNoteUrl || existing.voiceNoteUrl,
            history: {
                create: {
                    status: existing.status,
                    remarks: remarks || 'Added photo/video/voice note attachment',
                    mediaUrls: mediaUrls.length > 0 ? mediaUrls : null,
                    voiceNoteUrl: voiceNoteUrl || null,
                    actionById: actionById || null,
                },
            },
        },
        include: {
            incidentType: true,
            incidentSubType: true,
            reportedBy: {
                select: { id: true, name: true, email: true, mobile: true },
            },
            assignedTo: {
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

    return formatIncident(updated);
}

/**
 * Get Paginated List of Incidents
 */
async function getIncidents(queryParams, authUser, reqHeaders) {
    const {
        page = 1,
        limit = 50,
        status,
        incidentTypeId,
        incidentSubTypeId,
        reportedById,
        assignedToId,
        sortBy = 'createdAt',
        sortOrder = 'desc',
        search,
    } = queryParams;

    const where = {};

    if (authUser?.role !== 'Super Admin') {
        where.clientId = authUser?.clientId || 1000;
        if (reqHeaders?.['company']) {
            where.companyId = reqHeaders['company'];
        }
    }

    if (status) where.status = status;
    if (incidentTypeId) where.incidentTypeId = incidentTypeId;
    if (incidentSubTypeId) where.incidentSubTypeId = incidentSubTypeId;
    if (reportedById) where.reportedById = reportedById;
    if (assignedToId) where.assignedToId = assignedToId;

    if (search) {
        where.OR = [
            { incidentNumber: { contains: search, mode: 'insensitive' } },
            { title: { contains: search, mode: 'insensitive' } },
            { displayIncident: { contains: search, mode: 'insensitive' } },
            { description: { contains: search, mode: 'insensitive' } },
            { remarks: { contains: search, mode: 'insensitive' } },
        ];
    }

    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 50;
    const skip = (pageNum - 1) * limitNum;

    const [total, items] = await Promise.all([
        getIncidentModel().count({ where }),
        getIncidentModel().findMany({
            where,
            include: {
                incidentType: true,
                incidentSubType: true,
                reportedBy: {
                    select: { id: true, name: true, email: true, mobile: true },
                },
                assignedTo: {
                    select: { id: true, name: true, email: true, mobile: true },
                },
            },
            skip,
            take: limitNum,
            orderBy: { [sortBy]: sortOrder.toLowerCase() === 'asc' ? 'asc' : 'desc' },
        }),
    ]);

    const formattedList = items.map(formatIncident);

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
 * Get Incident Details with History
 */
async function getIncidentById(id) {
    const incident = await getIncidentModel().findUnique({
        where: { id },
        include: {
            incidentType: true,
            incidentSubType: true,
            reportedBy: {
                select: { id: true, name: true, email: true, mobile: true },
            },
            assignedTo: {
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

    if (!incident) {
        throw AppError.notFound('Incident not found');
    }

    return formatIncident(incident);
}

/**
 * View History Timeline
 */
async function getIncidentHistory(id) {
    const existing = await getIncidentModel().findUnique({ where: { id }, select: { id: true } });
    if (!existing) {
        throw AppError.notFound('Incident not found');
    }

    const history = await getIncidentHistoryModel().findMany({
        where: { incidentId: id },
        include: {
            actionBy: { select: { id: true, name: true, email: true } },
        },
        orderBy: { actionAt: 'desc' },
    });

    return history.map(h => ({
        id: h.id,
        status: h.status,
        remarks: h.remarks,
        mediaUrls: h.mediaUrls || [],
        voiceNoteUrl: h.voiceNoteUrl,
        actionAt: h.actionAt,
        actionById: h.actionById,
        actionByName: h.actionBy?.name || null,
        actionByEmail: h.actionBy?.email || null,
    }));
}

/**
 * Soft Delete Incident
 */
async function deleteIncident(id, actionById) {
    const existing = await getIncidentModel().findUnique({ where: { id } });
    if (!existing) {
        throw AppError.notFound('Incident not found');
    }

    const updated = await getIncidentModel().update({
        where: { id },
        data: {
            status: 'DELETED',
            history: {
                create: {
                    status: 'DELETED',
                    remarks: 'Incident deleted',
                    actionById: actionById || null,
                },
            },
        },
    });

    return {
        message: 'Incident deleted successfully',
        id: updated.id,
    };
}

module.exports = {
    createIncident,
    updateIncident,
    addIncidentMedia,
    addPhotoVideo: addIncidentMedia,
    getIncidents,
    getIncidentById,
    getIncidentHistory,
    deleteIncident,
};

