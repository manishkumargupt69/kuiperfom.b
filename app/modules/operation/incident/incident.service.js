const prisma = require('../../../shared/prisma/prisma');
const AppError = require('../../../shared/errors/AppError');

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

async function createIncident(payload) {
    const {
        incidentTypeId,
        incidentSubTypeId,
        title,
        description,
        reportedById,
        assignedToId,
        remarks,
        companyId,
        clientId,
        mediaUrls,
    } = payload;

    if (!title) {
        throw AppError.badRequest('title is required');
    }

    const incidentNumber = await generateIncidentNumber();

    const incident = await prisma.oPS_Incident.create({
        data: {
            incidentNumber,
            incidentTypeId: incidentTypeId || null,
            incidentSubTypeId: incidentSubTypeId || null,
            title,
            description: description || null,
            status: 'PENDING',
            reportedById: reportedById || null,
            assignedToId: assignedToId || null,
            remarks: remarks || null,
            companyId: companyId || null,
            clientId: clientId ? parseInt(clientId, 10) : null,
            history: {
                create: {
                    status: 'PENDING',
                    remarks: remarks || 'Incident reported',
                    mediaUrls: mediaUrls || null,
                    actionById: reportedById || null,
                },
            },
        },
        include: {
            history: true,
        },
    });

    return incident;
}

async function updateIncidentStatus(id, payload) {
    const { status, remarks, mediaUrls, actionById } = payload;

    const existing = await prisma.oPS_Incident.findUnique({
        where: { id },
    });

    if (!existing) {
        throw AppError.notFound('Incident not found');
    }

    const updated = await prisma.oPS_Incident.update({
        where: { id },
        data: {
            ...(status ? { status } : {}),
            ...(remarks ? { remarks } : {}),
            history: {
                create: {
                    status: status || existing.status,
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

async function getIncidents(query) {
    const { reportedById, assignedToId, status, search } = query;
    const where = {};

    if (reportedById) where.reportedById = reportedById;
    if (assignedToId) where.assignedToId = assignedToId;
    if (status) where.status = status;

    if (search) {
        where.OR = [
            { incidentNumber: { contains: search, mode: 'insensitive' } },
            { title: { contains: search, mode: 'insensitive' } },
            { description: { contains: search, mode: 'insensitive' } },
        ];
    }

    return prisma.oPS_Incident.findMany({
        where,
        include: {
            reportedBy: {
                select: { id: true, name: true, email: true },
            },
            assignedTo: {
                select: { id: true, name: true, email: true },
            },
        },
        orderBy: { createdAt: 'desc' },
    });
}

async function getIncidentById(id) {
    const incident = await prisma.oPS_Incident.findUnique({
        where: { id },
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

    if (!incident) {
        throw AppError.notFound('Incident not found');
    }

    return incident;
}

module.exports = {
    createIncident,
    updateIncidentStatus,
    getIncidents,
    getIncidentById,
};
