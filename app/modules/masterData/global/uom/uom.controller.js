const router = require('express').Router();
const { requestHandler } = require("../../../../shared/http/reqHandler");
const authService = require("../../../../auth/auth.service");
const prisma = require("../../../../shared/prisma/prisma");
const AppError = require("../../../../shared/errors/AppError");

const {
    fetchAllData,
    fetchById,
    addData,
    updateData,
    softDeleteData
} = require("../../../../shared/helpers/masterCreator")({ table: 'MST_GBL_UOM' });


router.all('*', authService.validate, authService.authorizeRole);

const protectedUomFields = [
    "id",
    "clientId",
    "createdBy",
    "createdById",
    "createdByRole",
    "createdAt",
    "updateBy",
    "updateAt",
    "deletedBy",
    "deletedAt",
    "deleted"
];

const removeProtectedUomFields = (body = {}) => {
    protectedUomFields.forEach((field) => {
        if (body[field] !== undefined) {
            delete body[field];
        }
    });
};

const normalizeUomOption = (option) => String(option ?? "").trim().toLowerCase();
const normalizeUomAlias = (alias) => {
    const value = String(alias ?? "").trim();
    return value || null;
};

const parseUomOption = (option) => {
    if (option && typeof option === "object" && !Array.isArray(option)) {
        const value = String(option.value ?? option.option ?? option.label ?? option.name ?? "").trim();
        if (!value) return null;

        return {
            value,
            aliasName: normalizeUomAlias(option.aliasName ?? option.alias ?? option.valueAlias),
        };
    }

    const value = String(option ?? "").trim();
    if (!value) return null;

    return { value, aliasName: null };
};

const serializeUomOption = ({ value, aliasName }) => (
    aliasName ? { value, aliasName } : value
);

const getUomOptionDetails = (options) => {
    if (Array.isArray(options)) {
        return options.map(parseUomOption).filter(Boolean);
    }

    if (Array.isArray(options?.labels)) {
        return options.labels.map((option, index) => {
            const detail = parseUomOption(option);
            if (!detail) return null;

            const aliasSource = Array.isArray(options.aliasNames)
                ? options.aliasNames[index]
                : options.aliases?.[detail.value] ?? options.aliases?.[detail.value.toLowerCase()];

            return {
                ...detail,
                aliasName: normalizeUomAlias(detail.aliasName ?? aliasSource),
            };
        }).filter(Boolean);
    }

    return [];
};

const getUomOptions = (options) => getUomOptionDetails(options).map((option) => option.value);

const normalizeUomOptionsPayload = (body = {}) => {
    if (body.options === undefined) {
        return;
    }

    const options = getUomOptionDetails(body.options);
    if (!options.length) {
        throw AppError.badRequest("At least one UOM option is required.");
    }

    const uniqueOptions = new Map();
    options.forEach((option) => {
        const key = normalizeUomOption(option.value);
        if (uniqueOptions.has(key)) {
            throw AppError.badRequest("Duplicate UOM option is not allowed.");
        }
        uniqueOptions.set(key, option);
    });

    body.options = Array.from(uniqueOptions.values()).map(serializeUomOption);
};

const ensureClientCanSaveUomOptions = async (req, { isUpdate = false } = {}) => {
    normalizeUomOptionsPayload(req.body);

    if (req.user.role === "Super Admin" || req.body.options === undefined) {
        return;
    }

    const currentRecord = isUpdate
        ? await prisma.MST_GBL_UOM.findUnique({
            where: { id: req.params.id },
            select: { id: true, typeId: true, clientId: true }
        })
        : null;

    if (isUpdate && !currentRecord) {
        throw AppError.notFound("UOM not found.");
    }

    if (isUpdate && currentRecord.clientId !== req.user.clientId) {
        throw AppError.forbidden("You cannot update Super Admin UOM data.");
    }

    const typeId = req.body.typeId || currentRecord?.typeId;
    if (!typeId) {
        throw AppError.badRequest("typeId is required.");
    }

    const superAdminRecords = await prisma.MST_GBL_UOM.findMany({
        where: {
            typeId,
            clientId: 1000,
            deleted: false,
            ...(isUpdate && { id: { not: req.params.id } })
        },
        select: { options: true }
    });

    const superAdminOptions = new Set(
        superAdminRecords
            .flatMap((record) => getUomOptions(record.options))
            .map(normalizeUomOption)
    );

    const clientOptions = getUomOptionDetails(req.body.options)
        .filter((option) => option.aliasName || !superAdminOptions.has(normalizeUomOption(option.value)));
    req.body.options = clientOptions.map(serializeUomOption);

    if (!req.body.options.length) {
        throw AppError.badRequest("Only client-owned UOM options or aliases for standard options can be saved.");
    }
};

const normalizeLabelFilterValue = (value) => {
    if (typeof value === "string") {
        return value.trim().toLowerCase();
    }

    if (value && typeof value === "object" && typeof value.contains === "string") {
        return value.contains.trim().toLowerCase();
    }

    return "";
};

const resolveLabelSearchValue = (payloadSection = {}) => {
    if (!payloadSection || typeof payloadSection !== "object") {
        return "";
    }

    return normalizeLabelFilterValue(payloadSection.label)
        || normalizeLabelFilterValue(payloadSection.labels)
        || normalizeLabelFilterValue(payloadSection.aliasName)
        || normalizeLabelFilterValue(payloadSection.alias)
        || normalizeLabelFilterValue(payloadSection.option)
        || normalizeLabelFilterValue(payloadSection.options);
};

const removeLabelSearchFields = (body = {}) => {
    ["label", "labels", "aliasName", "alias", "option", "options"].forEach((field) => {
        if (body?.filters?.[field] !== undefined) {
            delete body.filters[field];
        }

        if (body?.search?.[field] !== undefined) {
            delete body.search[field];
        }
    });
};

const hasMatchingUomLabel = (record, labelValue) => {
    if (!labelValue) {
        return true;
    }

    return getUomOptionDetails(record?.options).some((option) => (
        option.value.toLowerCase().includes(labelValue)
        || String(option.aliasName || "").toLowerCase().includes(labelValue)
    ));
};

const attachUomAccessFlags = (record, user = {}) => {
    if (!record || typeof record !== "object") {
        return record;
    }

    const isSuperAdminUser = user.role === "Super Admin";
    const isSuperAdminData = record.clientId === 1000;
    const isOwnClientData = record.clientId !== 1000;
    const canModify = isSuperAdminUser || isOwnClientData;
    const rawOptionDetails = Array.isArray(record.optionDetails) && record.optionDetails.length
        ? record.optionDetails.map((optionDetail) => ({
            value: optionDetail.value,
            aliasName: optionDetail.aliasName,
        })).filter((optionDetail) => optionDetail.value)
        : getUomOptionDetails(record.options);

    const optionDetails = rawOptionDetails.map((optionDetail) => {
        return {
            value: optionDetail.value,
            aliasName: optionDetail.aliasName,
            uomId: record.id,
            clientId: record.clientId,
            isSuperAdminData,
            isOwnClientData,
            canEdit: canModify,
            canDelete: canModify,
        };
    });

    return {
        ...record,
        ...(optionDetails.length ? {
            options: optionDetails.map((item) => item.aliasName || item.value),
            optionDetails,
        } : {}),
        isSuperAdminData,
        isOwnClientData,
        canEdit: canModify,
        canDelete: canModify,
    };
};

const attachUomAccessFlagsToResponse = (response, user = {}) => {
    if (Array.isArray(response?.data?.data)) {
        return {
            ...response,
            data: {
                ...response.data,
                data: response.data.data.map((record) => attachUomAccessFlags(record, user)),
            },
        };
    }

    if (response?.data?.data && typeof response.data.data === "object") {
        return {
            ...response,
            data: {
                ...response.data,
                data: attachUomAccessFlags(response.data.data, user),
            },
        };
    }

    if (response?.data && typeof response.data === "object") {
        return {
            ...response,
            data: attachUomAccessFlags(response.data, user),
        };
    }

    return response;
};

const buildUomOptionDetails = (records = [], user = {}) => {
    const optionMap = new Map();
    const isSuperAdminUser = user.role === "Super Admin";

    records.forEach((record) => {
        const isSuperAdminData = record.clientId === 1000;
        const isOwnClientData = record.clientId !== 1000;
        const canModify = isSuperAdminUser || isOwnClientData;

        getUomOptionDetails(record.options).forEach((optionDetail) => {
            const key = normalizeUomOption(optionDetail.value);
            const current = {
                value: optionDetail.value,
                aliasName: optionDetail.aliasName,
                uomId: record.id,
                clientId: record.clientId,
                isSuperAdminData,
                isOwnClientData,
                canEdit: canModify,
                canDelete: canModify,
            };

            const existing = optionMap.get(key);
            if (!existing || (isOwnClientData && optionDetail.aliasName)) {
                optionMap.set(key, {
                    ...(existing || {}),
                    ...current,
                    value: existing?.value || current.value,
                });
            }
        });
    });

    const sorting = Array.from(optionMap.values()).sort((a, b) => {
        const aValue = normalizeUomOption(a.value);
        const bValue = normalizeUomOption(b.value);
        return aValue.localeCompare(bValue);
    });

    return Array.from(sorting);
};

const mergeUomRecordsForSearch = (records = [], user = {}) => {
    const groups = new Map();

    records.forEach((record) => {
        const key = record.typeId || record.id;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(record);
    });

    return Array.from(groups.values()).map((groupRecords) => {
        const superAdminRecord = groupRecords.find((record) => record.clientId === 1000);
        const ownRecord = groupRecords.find((record) => record.clientId === user.clientId);
        const baseRecord = ownRecord || superAdminRecord || groupRecords[0];
        const orderedRecords = [
            ...groupRecords.filter((record) => record.clientId === 1000),
            ...groupRecords.filter((record) => record.clientId !== 1000)
        ];
        const optionDetails = buildUomOptionDetails(orderedRecords, user);
        return attachUomAccessFlags({
            ...baseRecord,
            options: optionDetails.map((item) => item.aliasName || item.value),
            optionDetails,
            superAdminUomId: superAdminRecord?.id || null,
            clientUomId: ownRecord?.id || null,
            sourceClientIds: [...new Set(groupRecords.map((record) => record.clientId))],
        }, user);
    });
};

const mergeUomSearchResponse = (response, req = {}) => {
    if (!Array.isArray(response?.data?.data)) {
        return attachUomAccessFlagsToResponse(response, req.user);
    }

    const data = mergeUomRecordsForSearch(response.data.data, req.user);
    const limit = Number(req.body?.limit || response.data?.data?.length || data.length || 1);

    return {
        ...response,
        data: {
            ...response.data,
            data,
            totalRecords: data.length,
            totalPages: data.length ? Math.ceil(data.length / limit) : 0,
            currentPage: Number(req.body?.page || 1),
        },
    };
};

const mergeUomDetailResponse = async (response, req = {}) => {
    const record = response?.data?.data;
    if (!record?.typeId) {
        return attachUomAccessFlagsToResponse(response, req.user);
    }

    const records = await prisma.MST_GBL_UOM.findMany({
        where: {
            typeId: record.typeId,
            clientId: { in: getUomClientScope(req.user) },
            deleted: false,
        },
    });

    const mergedRecord = mergeUomRecordsForSearch(records, req.user)
        .find((item) => item.typeId === record.typeId);

    if (!mergedRecord) {
        return attachUomAccessFlagsToResponse(response, req.user);
    }

    return {
        ...response,
        data: {
            ...response.data,
            data: {
                ...mergedRecord,
                requestedUomId: record.id,
            },
        },
    };
};

const getUomClientScope = (user = {}) => {
    if (user.role === "Super Admin") {
        return [1000];
    }

    return [user.clientId, 1000].filter((clientId) => clientId !== undefined && clientId !== null);
};

const setUomClientScope = (req) => {
    if (!req.body) {
        req.body = {};
    }

    const clientScope = getUomClientScope(req.user);
    req.body.clientId = req.user.role === "Super Admin" ? 1000 : clientScope;
    return clientScope;
};

const addOrMergeUomData = async (req) => {
    const clientId = req.user?.clientId ?? 1000;
    const existing = await prisma.MST_GBL_UOM.findFirst({
        where: {
            typeId: req.body.typeId,
            clientId,
            deleted: false
        }
    });

    if (!existing) {
        return addData(req);
    }

    const mergedOptions = new Map();
    [
        ...getUomOptionDetails(existing.options),
        ...getUomOptionDetails(req.body.options),
    ].forEach((option) => {
        mergedOptions.set(normalizeUomOption(option.value), option);
    });

    const updated = await prisma.MST_GBL_UOM.update({
        where: { id: existing.id },
        data: {
            ...req.body,
            options: Array.from(mergedOptions.values()).map(serializeUomOption),
            updateBy: req.user?.name || "System",
            updateAt: new Date(),
        }
    });

    return { message: "Data Update Successfully", data: updated };
};

const findAccessibleUomOptionRecord = async ({ uomId, typeId, value, user }) => {
    const normalizedValue = normalizeUomOption(value);
    const clientScope = getUomClientScope(user);
    let resolvedTypeId = typeId;

    if (uomId) {
        const selectedRecord = await prisma.MST_GBL_UOM.findFirst({
            where: {
                id: uomId,
                deleted: false,
                clientId: { in: clientScope },
            },
            select: { typeId: true },
        });

        resolvedTypeId = selectedRecord?.typeId || typeId;
    }

    const records = await prisma.MST_GBL_UOM.findMany({
        where: {
            deleted: false,
            clientId: { in: clientScope },
            ...(resolvedTypeId ? { typeId: resolvedTypeId } : { id: uomId }),
        },
        orderBy: { clientId: "asc" },
    });

    for (const record of records) {
        const matchedOption = getUomOptionDetails(record.options)
            .find((option) => (
                normalizeUomOption(option.value) === normalizedValue
                || normalizeUomOption(option.aliasName) === normalizedValue
            ));

        if (matchedOption) {
            return { ...record, matchedOption };
        }
    }

    return null;
};

const upsertUomAlias = async (req) => {
    const uomId = String(req.body?.uomId || "").trim();
    const typeId = String(req.body?.typeId || "").trim();
    const value = String(req.body?.value || req.body?.option || "").trim();
    const aliasName = normalizeUomAlias(req.body?.aliasName ?? req.body?.alias);

    if (!uomId && !typeId) {
        throw AppError.badRequest("uomId or typeId is required.");
    }

    if (!value) {
        throw AppError.badRequest("value is required.");
    }

    if (!aliasName) {
        throw AppError.badRequest("aliasName is required.");
    }

    const sourceRecord = await findAccessibleUomOptionRecord({
        uomId,
        typeId,
        value,
        user: req.user,
    });

    if (!sourceRecord) {
        throw AppError.notFound("UOM option not found or you do not have access to it.");
    }

    const clientId = req.user.role === "Super Admin" ? 1000 : req.user.clientId;
    const targetRecord = await prisma.MST_GBL_UOM.findFirst({
        where: {
            typeId: sourceRecord.typeId,
            clientId,
            deleted: false,
        },
    });
    const optionDetail = {
        value: sourceRecord.matchedOption?.value || value,
        aliasName,
    };

    if (!targetRecord) {
        const created = await prisma.MST_GBL_UOM.create({
            data: {
                typeId: sourceRecord.typeId,
                options: [serializeUomOption(optionDetail)],
                description: sourceRecord.description,
                clientId,
                createdBy: req.user?.name || "System",
                createdById: req.user?.id || "System",
                createdByRole: req.user?.role || "System",
            },
        });

        return {
            message: "UOM Alias saved successfully",
            data: attachUomAccessFlags(created, req.user),
        };
    }

    const normalizedValue = normalizeUomOption(value);
    const optionMap = new Map();
    getUomOptionDetails(targetRecord.options).forEach((option) => {
        optionMap.set(normalizeUomOption(option.value), option);
    });
    optionMap.set(normalizedValue, {
        ...(optionMap.get(normalizedValue) || {}),
        ...optionDetail,
    });

    const updated = await prisma.MST_GBL_UOM.update({
        where: { id: targetRecord.id },
        data: {
            options: Array.from(optionMap.values()).map(serializeUomOption),
            updateBy: req.user?.id || req.user?.name || "System",
            updateAt: new Date(),
        },
    });

    return {
        message: "UOM Alias saved successfully",
        data: attachUomAccessFlags(updated, req.user),
    };
};

const updateOrMergeClientUomData = async (req) => {
    if (req.user.role === "Super Admin") {
        await ensureClientCanSaveUomOptions(req, { isUpdate: true });
        return updateData(req);
    }

    const currentRecord = await prisma.MST_GBL_UOM.findUnique({
        where: { id: req.params.id },
        select: { id: true, typeId: true, clientId: true }
    });

    if (!currentRecord) {
        throw AppError.notFound("UOM not found.");
    }

    if (currentRecord.clientId === req.user.clientId) {
        await ensureClientCanSaveUomOptions(req, { isUpdate: true });
        return updateData(req);
    }

    if (currentRecord.clientId !== 1000) {
        throw AppError.forbidden("You cannot update another client's UOM data.");
    }

    req.body.typeId = currentRecord.typeId;
    await ensureClientCanSaveUomOptions(req);
    return addOrMergeUomData(req);
};

router.post('/search-uom', requestHandler(async (req) => {
    setUomClientScope(req);

    const labelFilterValue = resolveLabelSearchValue(req.body?.filters);
    const labelSearchValue = resolveLabelSearchValue(req.body?.search);
    const effectiveLabelValue = labelFilterValue || labelSearchValue;

    // Extract options.in before removeLabelSearchFields deletes it.
    // { "options": { "in": ["Each1", "KG"] } } → exact match against option value/aliasName.
    const optionsInFilter = (() => {
        const val = req.body?.filters?.options;
        if (val && typeof val === 'object' && Array.isArray(val.in) && val.in.length > 0) {
            return val.in.map((v) => normalizeUomOption(v));
        }
        return null;
    })();

    removeLabelSearchFields(req.body);

    const response = mergeUomSearchResponse(await fetchAllData(req), req);

    if (!effectiveLabelValue && !optionsInFilter) {
        return response;
    }

    if (!response?.data?.data) {
        return response;
    }

    let filteredData = response.data.data;

    if (effectiveLabelValue) {
        filteredData = filteredData.filter((item) => hasMatchingUomLabel(item, effectiveLabelValue));
    }

    if (optionsInFilter) {
        filteredData = filteredData
            .map((item) => {
                const matchedDetails = getUomOptionDetails(item?.options).filter((option) =>
                    optionsInFilter.some((v) =>
                        v === normalizeUomOption(option.value) ||
                        v === normalizeUomOption(option.aliasName)
                    )
                );
                if (!matchedDetails.length) return null;
                return {
                    ...item,
                    options: matchedDetails.map((o) => o.aliasName || o.value),
                    optionDetails: matchedDetails,
                };
            })
            .filter(Boolean);
    }

    return {
        ...response,
        data: {
            ...response.data,
            data: filteredData,
            totalRecords: filteredData.length,
            totalPages: filteredData.length ? 1 : 0,
            currentPage: 1,
        },
    };
}));

router.post('/details-uom/:id', requestHandler(async (req) => {
    setUomClientScope(req);
    return mergeUomDetailResponse(await fetchById(req), req);
}));

router.post('/add-uom', (req, res, next) => {
    return requestHandler(async (request) => {
        if (request.user.role !== "Super Admin") {
            throw AppError.forbidden("Only Super Admin can perform this action");
        }
        removeProtectedUomFields(request.body);
        await ensureClientCanSaveUomOptions(request);
        return addOrMergeUomData(request);
    })(req, res, next);
});

router.put('/update-uom/:id', requestHandler(async (req) => {
    if (req.user.role !== "Super Admin") {
        throw AppError.forbidden("Only Super Admin can perform this action");
    }
    removeProtectedUomFields(req.body);
    return updateOrMergeClientUomData(req);
}));

router.post('/upsert-alias', requestHandler(async (req) => {
    if (req.user.role === "Super Admin") {
        throw AppError.forbidden("Only client can perform this action");
    }
    return upsertUomAlias(req);
}));

router.delete('/delete-uom/:id?', requestHandler(softDeleteData));

module.exports = router;
