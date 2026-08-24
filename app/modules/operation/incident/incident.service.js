const prisma = require('../../../shared/prisma/prisma');
const AppError = require('../../../shared/errors/AppError');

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
    const count = await prisma.oPS_Incident.count({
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

    const incident = await prisma.oPS_Incident.create({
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
    const existing = await prisma.oPS_Incident.findUnique({ where: { id } });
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

    const updated = await prisma.oPS_Incident.update({
        where: { id },
        data: {
            ...updateData,
            history: {
                create: {
                    status: existing.status,
                    remarks: remarks || 'Incident updated',
                    mediaUrls: mediaUrls || existing.mediaUrls,
                    voiceNoteUrl: voiceNoteUrl || existing.voiceNoteUrl,
                    actionById: actionById || null,
                },
            },
        },
        include: {
            reportedBy: { select: { id: true, name: true, email: true } },
            assignedTo: { select: { id: true, name: true, email: true } },
            history: {
                include: { actionBy: { select: { id: true, name: true } } },
                orderBy: { actionAt: 'desc' },
            },
        },
    });

    return formatIncident(updated);
}

/**
 * 4.3 Action Buttons / Status Update for Incident
 * Supports Statuses: PENDING, STARTED, RESOLVED, HOLD, CANCELLED
 * Allows uploading Photo/Video (mediaUrls), Voice Note (voiceNoteUrl), and Remarks
 */
async function updateIncidentStatus(id, payload) {
    const { status, remarks, mediaUrls, voiceNoteUrl, actionById } = payload;

    const existing = await prisma.oPS_Incident.findUnique({
        where: { id },
    });

    if (!existing) {
        throw AppError.notFound('Incident not found');
    }

    const nextStatus = status || existing.status;

    const updated = await prisma.oPS_Incident.update({
        where: { id },
        data: {
            status: nextStatus,
            ...(remarks !== undefined ? { remarks } : {}),
            ...(mediaUrls !== undefined ? { mediaUrls } : {}),
            ...(voiceNoteUrl !== undefined ? { voiceNoteUrl } : {}),
            history: {
                create: {
                    status: nextStatus,
                    remarks: remarks || `Incident status updated to ${nextStatus}`,
                    mediaUrls: mediaUrls || null,
                    voiceNoteUrl: voiceNoteUrl || null,
                    actionById: actionById || null,
                },
            },
        },
        include: {
            reportedBy: {
                select: { id: true, name: true, email: true },
            },
            assignedTo: {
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

    return formatIncident(updated);
}

/**
 * 4.3 View and Report Incident List (Search & Sort)
 * Filter by reportedById, assignedToId, status, incidentTypeId, incidentSubTypeId, search, pagination, sorting
 */
async function getIncidents(query = {}) {
    const {
        reportedById,
        assignedToId,
        status,
        incidentTypeId,
        incidentSubTypeId,
        search,
        page = 1,
        limit = 50,
        sortBy = 'createdAt',
        sortOrder = 'desc',
    } = query;

    const where = {};

    if (reportedById) where.reportedById = reportedById;
    if (assignedToId) where.assignedToId = assignedToId;
    if (status) where.status = status;
    if (incidentTypeId) where.incidentTypeId = incidentTypeId;
    if (incidentSubTypeId) where.incidentSubTypeId = incidentSubTypeId;

    if (search) {
        where.OR = [
            { incidentNumber: { contains: search, mode: 'insensitive' } },
            { title: { contains: search, mode: 'insensitive' } },
            { description: { contains: search, mode: 'insensitive' } },
            { remarks: { contains: search, mode: 'insensitive' } },
        ];
    }

    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 50;
    const skip = (pageNum - 1) * limitNum;

    const [total, items] = await Promise.all([
        prisma.oPS_Incident.count({ where }),
        prisma.oPS_Incident.findMany({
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
    const incident = await prisma.oPS_Incident.findUnique({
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
 * View History Timeline for Incident
 */
async function getIncidentHistory(id) {
    const existing = await prisma.oPS_Incident.findUnique({ where: { id }, select: { id: true } });
    if (!existing) {
        throw AppError.notFound('Incident not found');
    }

    const history = await prisma.oPS_Incident_History.findMany({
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
    }));
}

/**
 * Action Button: Add Photo / Video to Incident
 */
async function addPhotoVideo(id, payload) {
    const { mediaUrls, remarks, actionById } = payload;
    const existing = await prisma.oPS_Incident.findUnique({ where: { id } });
    if (!existing) {
        throw AppError.notFound('Incident not found');
    }

    const currentMedia = Array.isArray(existing.mediaUrls) ? existing.mediaUrls : [];
    const newMedia = Array.isArray(mediaUrls) ? mediaUrls : (mediaUrls ? [mediaUrls] : []);
    const mergedMedia = [...new Set([...currentMedia, ...newMedia])];

    const updated = await prisma.oPS_Incident.update({
        where: { id },
        data: {
            mediaUrls: mergedMedia,
            history: {
                create: {
                    status: existing.status,
                    remarks: remarks || 'Photo/Video attached',
                    mediaUrls: newMedia,
                    actionById: actionById || null,
                },
            },
        },
        include: {
            reportedBy: { select: { id: true, name: true, email: true } },
            assignedTo: { select: { id: true, name: true, email: true } },
            history: {
                include: { actionBy: { select: { id: true, name: true } } },
                orderBy: { actionAt: 'desc' },
            },
        },
    });

    return formatIncident(updated);
}

module.exports = {
    createIncident,
    updateIncident,
    updateIncidentStatus,
    addPhotoVideo,
    getIncidents,
    getIncidentById,
    getIncidentHistory,
};
