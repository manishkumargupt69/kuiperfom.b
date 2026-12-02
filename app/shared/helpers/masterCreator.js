const prisma = require('../prisma/prisma');
const { getModelFieldsWithTypes, getModelFieldNames, getRelationType, getRelatedModelName, getRelationFromFields } = require('./dmmfHelper');
const { getLabel, resolveLang, Label } = require('../../../labels/label');
const commonUtil = require("./commonUtil");
const commonErrorHandler = require('../errors/commonErrorHandler');
const AppError = require('../errors/AppError');
const tableSettingMap = require("../reporting/tableSettingMap");
const { exportTableReport } = require('../reporting/reportDownloadService');

const DEFAULT_EXPORT_LIMIT = 10000;

const getPrismaModel = (targetPrisma, table) => {
    const client = targetPrisma || prisma;
    if (client[table]) return client[table];
    const camelTable = table.charAt(0).toLowerCase() + table.slice(1);
    if (client[camelTable]) return client[camelTable];
    throw AppError.internalServerError(`Prisma model '${table}' is not initialized on Prisma client. Please run 'npx prisma generate'.`);
};

const GEO_CLIENT_WISE_CONFIG = {
    MST_ADM_GEO_City: {
        relationKey: 'clientWiseCity',
    },
    MST_OPS_GEO_PostalCode: {
        relationKey: 'area',
        nestedRelationKey: 'MST_ADM_GEO_City_ClientWise',
    },
    MST_OPS_GEO_PostalCode_Area: {
        relationKey: 'MST_ADM_GEO_City_ClientWise',
    },
    MST_OPS_GEO_Suburb: {
        relationKey: 'MST_ADM_GEO_City_ClientWise',
    },
};

const getScopedCompanyAndClient = ({ companyId, clientId }) => {
    const targetCompanyId = Array.isArray(companyId)
        ? companyId.find(id => id && String(id).trim() !== '')
        : companyId;

    const targetClientId = Array.isArray(clientId)
        ? clientId.find(id => id && id !== 1000)
        : clientId;

    return { targetCompanyId, targetClientId };
};

const buildGeoClientWiseIncludeConfig = ({ companyId, clientId, select, include, relationKey, nestedRelationKey }) => {
    const { targetCompanyId, targetClientId } = getScopedCompanyAndClient({ companyId, clientId });

    const scopedWhere = {
        ...(targetCompanyId && { companyId: targetCompanyId }),
        ...(targetClientId && { clientId: targetClientId })
    };

    const branchInclude = {
        deliveryBranch: true,
        pickupBranch: true,
        hub: true,
        salesOffice: true
    };

    const branchSelect = {
        id: true,
        companyId: true,
        clientId: true,
        deliveryBranch: { select: { id: true, branchName: true, branchCode: true } },
        pickupBranch: { select: { id: true, branchName: true, branchCode: true } },
        hub: { select: { id: true, branchName: true, branchCode: true } },
        salesOffice: { select: { id: true, branchName: true, branchCode: true } }
    };

    const nestedIncludeConfig = nestedRelationKey
        ? {
            [relationKey]: {
                include: {
                    [nestedRelationKey]: {
                        where: scopedWhere,
                        include: branchInclude
                    }
                }
            }
        }
        : {
            [relationKey]: {
                where: scopedWhere,
                include: branchInclude
            }
        };

    const nestedSelectConfig = nestedRelationKey
        ? {
            [relationKey]: {
                select: {
                    id: true,
                    name: true,
                    code: true,
                    [nestedRelationKey]: {
                        where: scopedWhere,
                        select: branchSelect
                    }
                }
            }
        }
        : {
            [relationKey]: {
                where: scopedWhere,
                select: branchSelect
            }
        };

    if (!select) {
        if (!include) include = {};
        Object.assign(include, nestedIncludeConfig);
        return { select, include };
    }

    if (typeof select === 'object' && !Array.isArray(select)) {
        Object.assign(select, nestedSelectConfig);
    }

    return { select, include };
};

const applyGeoClientWiseInclude = ({ table, companyId, clientId, select, include }) => {
    const config = GEO_CLIENT_WISE_CONFIG[table];
    if (!config) {
        return { select, include };
    }

    return buildGeoClientWiseIncludeConfig({
        companyId,
        clientId,
        select,
        include,
        relationKey: config.relationKey,
        nestedRelationKey: config.nestedRelationKey
    });
};

const getSoftDeleteFieldMeta = async (table) => {
    const fieldNames = await getModelFieldNames(table);

    return {
        hasDeleted: fieldNames.includes('deleted'),
        hasDeletedAt: fieldNames.includes('deletedAt'),
        hasDeletedBy: fieldNames.includes('deletedBy'),
        hasIsActive: fieldNames.includes('isActive'),
        hasActive: fieldNames.includes('active')
    };
};

const applyDefaultNotDeletedFilter = async ({ table, where = {}, includeDeleted = false }) => {
    const shouldIncludeDeleted = includeDeleted === true || includeDeleted === 'true';

    if (shouldIncludeDeleted) {
        return where;
    }

    const softDeleteMeta = await getSoftDeleteFieldMeta(table);
    if (!softDeleteMeta.hasDeleted) {
        return where;
    }

    if (where.deleted === undefined) {
        where.deleted = false;
    }

    return where;
};

const applyScopedFieldFilter = async ({ table, where, field, value }) => {
    if (value === undefined || value === null || String(value).trim() === '') {
        return;
    }

    const fieldNames = await getModelFieldNames(table);
    if (fieldNames.includes(field)) {
        where[field] = value;
    }
};

const applyCompanyIdFilter = async ({ table, where, companyId }) => {
    if (companyId === undefined || companyId === null) return;

    const modelFields = await getModelFieldsWithTypes(table);
    if (!modelFields || !modelFields.companyId) return;

    const isNullable = !modelFields.companyId.isRequired;
    const incoming = Array.isArray(companyId) ? companyId : [companyId];
    const validIds = incoming
        .map(id => (id ? String(id).trim() : ""))
        .filter(id => id !== "");

    const hasEmptyOrNull = incoming.some(id => !id || String(id).trim() === "");

    const orConditions = [];

    if (validIds.length > 0) {
        orConditions.push({ companyId: { in: validIds } });
    }

    if (hasEmptyOrNull) {
        if (isNullable) {
            orConditions.push({ companyId: null });
        }
        orConditions.push({ companyId: "" });
    }

    if (orConditions.length > 0) {
        if (!where.AND) where.AND = [];
        if (orConditions.length === 1) {
            where.AND.push(orConditions[0]);
        } else {
            where.AND.push({ OR: orConditions });
        }
    }
};

const cleanObjectFields = (obj, keysToRemove) => {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return obj;
    const cleaned = { ...obj };
    keysToRemove.forEach(k => delete cleaned[k]);
    return cleaned;
};

const formatAndCleanRecord = (data) => {
    if (!data) return data;

    if (Array.isArray(data)) {
        return data.map(formatAndCleanRecord);
    }

    if (typeof data !== 'object') return data;

    const cleaned = { ...data };

    // Format workGroup if present
    if (cleaned.workGroup && typeof cleaned.workGroup === 'object') {
        const grpVal = cleaned.workGroup.itemWorkGroupName || cleaned.workGroup.itemWorkGroup?.codeValue || cleaned.workGroup.itemWorkGroup?.name || cleaned.workGroup.name || null;
        cleaned.workGroup.itemWorkGroupName = grpVal;
        cleaned.workGroup.name = grpVal;

        if (cleaned.workGroup._autoInjectedItemWorkGroup) {
            delete cleaned.workGroup.itemWorkGroup;
            delete cleaned.workGroup._autoInjectedItemWorkGroup;
        } else if (cleaned.workGroup.itemWorkGroup) {
            cleaned.workGroup.itemWorkGroup = cleanObjectFields(cleaned.workGroup.itemWorkGroup, [
                'clientId', 'createdByRole', 'createdById', 'createdBy', 'createdAt', 'updateBy', 'updateAt', 'companyId', 'deletedBy', 'deletedAt', 'deleted', 'isActive', 'codeType', 'moduleName'
            ]);
        }

        cleaned.workGroup = cleanObjectFields(cleaned.workGroup, [
            'clientId', 'companyId', 'createdByRole', 'createdById', 'createdBy', 'createdAt', 'updateBy', 'updateAt', 'deletedBy', 'deletedAt', 'deleted', 'isActive'
        ]);
    }

    // Format workSubGroup if present
    if (cleaned.workSubGroup && typeof cleaned.workSubGroup === 'object') {
        const subVal = cleaned.workSubGroup.itemWorkSubGroupName || cleaned.workSubGroup.itemWorkSubGroup?.codeValue || cleaned.workSubGroup.itemWorkSubGroup?.name || cleaned.workSubGroup.name || null;
        cleaned.workSubGroup.itemWorkSubGroupName = subVal;
        cleaned.workSubGroup.name = subVal;

        if (cleaned.workSubGroup._autoInjectedItemWorkSubGroup) {
            delete cleaned.workSubGroup.itemWorkSubGroup;
            delete cleaned.workSubGroup._autoInjectedItemWorkSubGroup;
        } else if (cleaned.workSubGroup.itemWorkSubGroup) {
            cleaned.workSubGroup.itemWorkSubGroup = cleanObjectFields(cleaned.workSubGroup.itemWorkSubGroup, [
                'clientId', 'createdByRole', 'createdById', 'createdBy', 'createdAt', 'updateBy', 'updateAt', 'companyId', 'deletedBy', 'deletedAt', 'deleted', 'isActive', 'codeType', 'moduleName'
            ]);
        }

        cleaned.workSubGroup = cleanObjectFields(cleaned.workSubGroup, [
            'clientId', 'companyId', 'createdByRole', 'createdById', 'createdBy', 'createdAt', 'updateBy', 'updateAt', 'deletedBy', 'deletedAt', 'deleted', 'isActive'
        ]);
    }

    // Format workItem if present
    if (cleaned.workItem && typeof cleaned.workItem === 'object') {
        cleaned.workItem = cleanObjectFields(cleaned.workItem, [
            'goodsServiceId', 'itemTypeId', 'purposeId', 'partModel', 'weightKg', 'volume', 'ghu', 'workGroupId', 'workSubGroupId',
            'usedInItemCodeId', 'defaultFitmentPos', 'afterUseId', 'itemGroupId', 'itemSubGroupId', 'hsnSacCodeId', 'invTracking',
            'invTrackingMethodId', 'minStockLevel', 'maxStockLevel', 'reorderLevel', 'reorderQty', 'leadTime', 'defaultLocation',
            'safetyStock', 'purchasePrice', 'preferredVendorId', 'accountId', 'vendorPartCode', 'vendorLeadTime', 'moq', 'warrantyPeriod',
            'assetTypeId', 'assetId', 'isFixedAsset', 'assetCodePrefix', 'serialNumber', 'depreciationMethodId', 'expectedLife',
            'fsnCategoryId', 'metalTypeId', 'barCodePrint', 'expectedLifeKms', 'expectedLifeMonths', 'expedtedLife', 'actualLifeKms',
            'actualLifeMonths', 'makeId', 'productId', 'modelId', 'used', 'inWardUnit', 'outWardUnit', 'deadStockDays', 'MRP',
            'openingRate', 'discount', 'isActive', 'clientId', 'createdAt', 'updateAt', 'updateBy', 'createdBy', 'createdByRole',
            'createdById', 'weightuom', 'volumeUom', 'companyId', 'deletedBy', 'deletedAt', 'deleted'
        ]);
    }

    // Format company if present
    if (cleaned.company && typeof cleaned.company === 'object') {
        cleaned.company = cleanObjectFields(cleaned.company, [
            'countryId', 'legalName', 'address1', 'address2', 'cityId', 'stateId', 'postalCodeId', 'CIN', 'panNo', 'tanNo',
            'active', 'clientId', 'createdByRole', 'createdById', 'createdBy', 'createdAt', 'updateBy', 'updateAt',
            'deletedBy', 'deletedAt', 'deleted'
        ]);
    }

    // Format city if present
    if (cleaned.city && typeof cleaned.city === 'object') {
        cleaned.city = cleanObjectFields(cleaned.city, [
            'latitude', 'longitude', 'clientId', 'isActive', 'createdByRole', 'createdById', 'createdBy', 'createdAt',
            'updateBy', 'updateAt', 'companyId', 'deletedBy', 'deletedAt', 'deleted'
        ]);
    }

    // Format user relations (assignedToUser, createdBy, actionBy) if present
    ['assignedToUser', 'createdBy', 'actionBy', 'user'].forEach(userKey => {
        if (cleaned[userKey] && typeof cleaned[userKey] === 'object') {
            cleaned[userKey] = cleanObjectFields(cleaned[userKey], [
                'pwdHash', 'otp', 'mpin', 'loginOtp', 'loginOtpExpiry', 'otpExpiry', 'failedAttempts', 'isAdmin', 'isSuperAdmin',
                'role', 'primary', 'surface', 'darkTheme', 'menuMode', 'menuTheme', 'topbarTheme', 'menuProfilePosition',
                'fontFamily', 'deletedBy', 'deletedAt', 'deleted', 'createdByRole', 'createdById', 'createdBy', 'createdAt',
                'updateBy', 'updateAt', 'profileUpdateBy', 'profileUpdateAt', 'companyId', 'defaultRoleId', 'defaultRoleName',
                'defaultCompanyId', 'defaultCompanyName', 'defaultBranchId', 'defaultBranchName', 'defaultFinancialYear', 'defaultLanguage'
            ]);
        }
    });

    // Format nested workItemProjects array if present
    if (Array.isArray(cleaned.workItemProjects)) {
        cleaned.workItemProjects = cleaned.workItemProjects.map(formatAndCleanRecord);
    }

    // Format nested assignedUsers array if present
    if (Array.isArray(cleaned.assignedUsers)) {
        cleaned.assignedUsers = cleaned.assignedUsers.map(formatAndCleanRecord);
    }

    return cleaned;
};

const sanitizeNestedRelationArgs = async (relatedModelName, relationArgs) => {
    if (!relationArgs || typeof relationArgs !== 'object' || Array.isArray(relationArgs)) {
        return relationArgs;
    }

    let sanitized = { ...relationArgs };

    if (relatedModelName === 'MST_FLT_Item_Work_Group') {
        if (sanitized.select && typeof sanitized.select === 'object' && !Array.isArray(sanitized.select)) {
            sanitized.select.itemWorkGroupName = true;
            if (!sanitized.select.itemWorkGroup) {
                sanitized.select.itemWorkGroup = { select: { id: true, codeValue: true, name: true } };
                sanitized.select._autoInjectedItemWorkGroup = true;
            }
        } else if (sanitized.include && typeof sanitized.include === 'object' && !Array.isArray(sanitized.include)) {
            if (!sanitized.include.itemWorkGroup) {
                sanitized.include.itemWorkGroup = true;
            }
        }
    }

    if (relatedModelName === 'MST_FLT_Item_Work_Sub_Group') {
        if (sanitized.select && typeof sanitized.select === 'object' && !Array.isArray(sanitized.select)) {
            sanitized.select.itemWorkSubGroupName = true;
            if (!sanitized.select.itemWorkSubGroup) {
                sanitized.select.itemWorkSubGroup = { select: { id: true, codeValue: true, name: true } };
                sanitized.select._autoInjectedItemWorkSubGroup = true;
            }
        } else if (sanitized.include && typeof sanitized.include === 'object' && !Array.isArray(sanitized.include)) {
            if (!sanitized.include.itemWorkSubGroup) {
                sanitized.include.itemWorkSubGroup = true;
            }
        }
    }

    if (relationArgs.select && typeof relationArgs.select === 'object' && !Array.isArray(relationArgs.select)) {
        sanitized.select = await sanitizeSelectForModel(relatedModelName, relationArgs.select);
    }

    if (relationArgs.include && typeof relationArgs.include === 'object' && !Array.isArray(relationArgs.include)) {
        sanitized.include = await sanitizeIncludeForModel(relatedModelName, relationArgs.include);
    }

    if (sanitized.select && sanitized.include && typeof sanitized.select === 'object' && typeof sanitized.include === 'object') {
        sanitized.select = {
            ...sanitized.select,
            ...sanitized.include
        };
        delete sanitized.include;
    }

    return sanitized;
};

const sanitizeIncludeForModel = async (modelName, include) => {
    if (!include || typeof include !== 'object' || Array.isArray(include)) {
        return include;
    }

    const validFields = new Set(await getModelFieldNames(modelName));
    const sanitized = {};

    for (const [fieldName, fieldValue] of Object.entries(include)) {
        if (!validFields.has(fieldName)) continue;

        const relatedModelName = await getRelatedModelName(modelName, fieldName);
        if (!relatedModelName) continue;

        if (fieldValue === true) {
            if (relatedModelName === 'MST_FLT_Item_Work_Group') {
                sanitized[fieldName] = { include: { itemWorkGroup: true } };
            } else if (relatedModelName === 'MST_FLT_Item_Work_Sub_Group') {
                sanitized[fieldName] = { include: { itemWorkSubGroup: true } };
            } else {
                sanitized[fieldName] = true;
            }
            continue;
        }

        if (fieldValue && typeof fieldValue === 'object' && !Array.isArray(fieldValue)) {
            sanitized[fieldName] = await sanitizeNestedRelationArgs(relatedModelName, fieldValue);
            continue;
        }

        sanitized[fieldName] = fieldValue;
    }

    return sanitized;
};

const sanitizeSelectForModel = async (modelName, select) => {
    if (!select || typeof select !== 'object' || Array.isArray(select)) {
        return select;
    }

    const validFields = new Set(await getModelFieldNames(modelName));
    const sanitized = {};

    if (validFields.has('id')) {
        sanitized.id = true;
    }

    for (const [fieldName, fieldValue] of Object.entries(select)) {
        if (!validFields.has(fieldName)) continue;

        const relatedModelName = await getRelatedModelName(modelName, fieldName);
        if (!relatedModelName) {
            sanitized[fieldName] = fieldValue;
            continue;
        }

        const fromFields = await getRelationFromFields(modelName, fieldName);
        if (Array.isArray(fromFields) && fromFields.length > 0) {
            fromFields.forEach(fk => {
                if (validFields.has(fk)) sanitized[fk] = true;
            });
        }

        if (fieldValue === true) {
            if (relatedModelName === 'MST_FLT_Item_Work_Group') {
                sanitized[fieldName] = { select: { id: true, itemWorkGroupName: true, itemWorkGroup: { select: { id: true, codeValue: true, name: true } } } };
            } else if (relatedModelName === 'MST_FLT_Item_Work_Sub_Group') {
                sanitized[fieldName] = { select: { id: true, itemWorkSubGroupName: true, itemWorkSubGroup: { select: { id: true, codeValue: true, name: true } } } };
            } else {
                sanitized[fieldName] = true;
            }
            continue;
        }

        if (fieldValue && typeof fieldValue === 'object' && !Array.isArray(fieldValue)) {
            sanitized[fieldName] = await sanitizeNestedRelationArgs(relatedModelName, fieldValue);
            continue;
        }

        sanitized[fieldName] = fieldValue;
    }

    return sanitized;
};


const getTranslatedFields = async ({ table, entityId, languageCode }) => {
    if (!languageCode || languageCode === 'en') return {};

    const translations = await prisma.MST_GBL_Translation.findMany({
        where: { entityType: table, entityId, languageCode },
    });

    return translations.reduce((acc, tr) => {
        const key = tr.key?.split('.').pop();
        if (key) acc[key] = tr.value;
        return acc;
    }, {});
};

const extractDeleteIds = (req) => {
    const body = req.body || {};
    const paramId = req.params?.id;

    if (Array.isArray(body.ids)) {
        return body.ids
            .map(id => typeof id === 'string' ? id.trim() : id)
            .filter(id => id !== undefined && id !== null && String(id).trim() !== '');
    }

    if (body.id !== undefined && body.id !== null && String(body.id).trim() !== '') {
        return [body.id];
    }

    if (paramId !== undefined && paramId !== null && String(paramId).trim() !== '') {
        return [paramId];
    }

    return [];
};

const constructFilter = async (body, modelName) => {
    const {
        page = 1,
        limit = 150,
        sortBy = 'createdAt',
        sortOrder = 'desc',
        search = {},
        filters = {},
        select,
        include,
        distinctField,
    } = body;

    if (body.isActive !== undefined && filters.isActive === undefined) {
        filters.isActive = body.isActive;
    }

    const globalSearchFields = await getModelFieldsWithTypes(modelName);
    const where = {};

    // 🔹 GLOBAL SEARCH
    if (search.name) {
        const keyword = search.name.toString().trim();
        const orConditions = Object.entries(globalSearchFields).flatMap(([field, type]) => {
            if (type.isList) return [];

            switch (type.type) {
                case 'String':
                    return [{ [field]: { contains: keyword, mode: 'insensitive' } }];
                case 'Int':
                case 'Float':
                    return !isNaN(keyword) ? [{ [field]: Number(keyword) }] : [];
                case 'BigInt':
                    try {
                        return !isNaN(keyword) ? [{ [field]: BigInt(keyword) }] : [];
                    } catch {
                        return [];
                    }
                case 'Boolean':
                    return ['true', 'false'].includes(keyword.toLowerCase())
                        ? [{ [field]: keyword.toLowerCase() === 'true' }]
                        : [];
                case 'DateTime':
                    if (/^\d{4}-\d{2}-\d{2}/.test(keyword)) {
                        const date = new Date(keyword);
                        if (!isNaN(date.getTime())) return [{ [field]: date }];
                    }
                    return [];
                default:
                    return [];
            }
        });

        if (orConditions.length) {
            where.OR = orConditions;
        }
    }

    // 🔹 CONDITION BUILDER (supports nested fields)
    // constructFilter.js — buildCondition function replace karo

    const buildCondition = async (key, cond, currentModelName = modelName) => {
        if (cond === null || cond === undefined) return { [key]: cond };

        const parts = key.split(".");

        if (parts.length > 1) {
            const [relation, ...rest] = parts;
            const nestedKey = rest.join(".");

            const isManyRelation = await getRelationType(currentModelName, relation);
            const wrapper = isManyRelation ? 'some' : 'is';

            // ✅ Related model ka naam lo
            const relatedModelName = await getRelatedModelName(currentModelName, relation);

            return {
                [relation]: {
                    [wrapper]: await buildCondition(nestedKey, cond, relatedModelName) // ✅ related model pass karo
                }
            };
        }

        // ✅ Current model ke fields fetch karo (nested model support)
        const currentModelFields = await getModelFieldsWithTypes(currentModelName);
        const fieldMeta = currentModelFields[key];

        const buildBlankCondition = (blank) => {
            const wantsBlank = blank === true || blank === 'true';
            const isString = fieldMeta?.type === 'String';
            const isOptional = fieldMeta?.isRequired === false;

            if (wantsBlank) {
                if (isString && isOptional) return { OR: [{ [key]: null }, { [key]: '' }] };
                if (isString) return { [key]: '' };
                if (isOptional) return { [key]: null };
                return {};
            }

            if (isString && isOptional) {
                return { AND: [{ [key]: { not: null } }, { [key]: { not: '' } }] };
            }

            if (isString) return { [key]: { not: '' } };
            if (isOptional) return { [key]: { not: null } };
            return {};
        };

        if (fieldMeta?.isList) {
            if (Array.isArray(cond)) return { [key]: { hasSome: cond } };
            if (typeof cond !== "object") return { [key]: { has: cond } };
            if (cond.has !== undefined) return { [key]: { has: cond.has } };
            if (cond.contains !== undefined) return { [key]: { has: cond.contains } };
            if (Array.isArray(cond.hasSome)) return { [key]: { hasSome: cond.hasSome } };
            if (Array.isArray(cond.hasEvery)) return { [key]: { hasEvery: cond.hasEvery } };
            if (cond.isEmpty !== undefined) return { [key]: { isEmpty: cond.isEmpty } };

            return { [key]: cond };
        }

        // Primitive value
        if (typeof cond !== "object" || Array.isArray(cond)) {
            if (fieldMeta?.type === "String" && typeof cond === "string") {
                return { [key]: { equals: cond, mode: "insensitive" } };
            }
            return { [key]: cond };
        }

        if (cond.blank !== undefined) {
            return buildBlankCondition(cond.blank);
        }

        // ENUM
        if (fieldMeta?.kind === "enum") {
            if (cond.equals) return { [key]: { equals: cond.equals } };
            if (Array.isArray(cond.in)) return { [key]: { in: cond.in } };
            return { [key]: { equals: cond } };
        }

        // STRING ✅ mode correctly lagega ab
        if (fieldMeta?.type === "String") {
            const isCaseSensitive = cond.caseSensitive === true;
            const mode = isCaseSensitive ? undefined : "insensitive";
            const notContains = cond.notContains ?? cond.doesNotContain ?? cond.not_contains;

            if (notContains !== undefined)
                return { [key]: { not: { contains: notContains }, ...(mode && { mode }) } };
            if (cond.contains !== undefined)
                return { [key]: { contains: cond.contains, ...(mode && { mode }) } };
            if (cond.startsWith !== undefined)
                return { [key]: { startsWith: cond.startsWith, ...(mode && { mode }) } };
            if (cond.endsWith !== undefined)
                return { [key]: { endsWith: cond.endsWith, ...(mode && { mode }) } };
            if (cond.equals !== undefined)
                return { [key]: { equals: cond.equals, ...(mode && { mode }) } };
            if (cond.not !== undefined)
                return { [key]: { not: cond.not, ...(mode && { mode }) } };
            if (Array.isArray(cond.in))
                return { [key]: { in: cond.in } };

            return { [key]: { ...cond, ...(mode && { mode }) } };
        }

        // JSON
        if (fieldMeta?.type === "Json") {
            const jsonCondition = {};

            if (Array.isArray(cond.path)) {
                jsonCondition.path = cond.path;
            }

            if (cond.contains !== undefined) {
                jsonCondition.string_contains = cond.contains;
            }

            if (cond.startsWith !== undefined) {
                jsonCondition.string_starts_with = cond.startsWith;
            }

            if (cond.endsWith !== undefined) {
                jsonCondition.string_ends_with = cond.endsWith;
            }

            if (cond.array_contains !== undefined) {
                jsonCondition.array_contains = cond.array_contains;
            }

            if (cond.equals !== undefined) {
                jsonCondition.equals = cond.equals;
            }

            if (cond.not !== undefined) {
                jsonCondition.not = cond.not;
            }

            return { [key]: Object.keys(jsonCondition).length ? jsonCondition : cond };
        }

        // DateTime — convert string values to Date objects
        if (fieldMeta?.type === 'DateTime') {
            const toDate = (v) => (typeof v === 'string' ? new Date(v) : v);
            const dtCond = {};
            const dtAliases = {
                greaterThan: 'gt', gt: 'gt',
                greaterThanOrEqual: 'gte', gte: 'gte',
                lessThan: 'lt', lt: 'lt',
                lessThanOrEqual: 'lte', lte: 'lte',
                equals: 'equals', not: 'not',
            };
            let hasDt = false;
            for (const [alias, prismaOp] of Object.entries(dtAliases)) {
                if (cond[alias] !== undefined) {
                    dtCond[prismaOp] = toDate(cond[alias]);
                    hasDt = true;
                }
            }
            if (hasDt) return { [key]: dtCond };
        }

        // NUMERIC (Int, Float, BigInt, Decimal)
        if (['Int', 'Float', 'BigInt', 'Decimal'].includes(fieldMeta?.type) || !fieldMeta) {
            const numericCond = {};
            const aliases = {
                greaterThan: 'gt', gt: 'gt',
                greaterThanOrEqual: 'gte', gte: 'gte',
                lessThan: 'lt', lt: 'lt',
                lessThanOrEqual: 'lte', lte: 'lte',
                equals: 'equals', not: 'not',
                in: 'in', notIn: 'notIn',
            };
            let hasAlias = false;
            for (const [alias, prismaOp] of Object.entries(aliases)) {
                if (cond[alias] !== undefined) {
                    numericCond[prismaOp] = cond[alias];
                    hasAlias = true;
                }
            }
            if (hasAlias) return { [key]: numericCond };
        }

        return { [key]: cond };
    };

    const mergeBuiltCondition = (target, built) => {
        if (!built || Object.keys(built).length === 0) return;

        const { AND, OR, ...rest } = built;

        if (Array.isArray(AND) && AND.length) {
            target.AND = [...(target.AND || []), ...AND];
        }

        if (Array.isArray(OR) && OR.length) {
            target.AND = [...(target.AND || []), { OR }];
        }

        Object.assign(target, rest);
    };

    // 🔹 APPLY FILTERS
    // 🔹 APPLY FILTERS
    for (const [key, value] of Object.entries(filters)) {

        if (['createdAt', 'updatedAt'].includes(key) && Array.isArray(value) && value.length === 2) {
            where[key] = { gte: new Date(value[0]), lte: new Date(value[1]) };
            continue;
        }

        // Any DateTime field sent as [start, end] array → range filter
        if (Array.isArray(value) && value.length === 2 && !value.some(v => typeof v === 'object')) {
            const d0 = new Date(value[0]);
            const d1 = new Date(value[1]);
            if (!isNaN(d0) && !isNaN(d1)) {
                where[key] = { gte: d0, lte: d1 };
                continue;
            }
        }

        if (key === 'isActive') {
            where[key] = value === 'true' || value === true;
            continue;
        }

        if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
            if (value.some || value.every || value.none) {
                where[key] = value;
                continue;
            }

            if (Array.isArray(value.conditions)) {
                const subConditions = await Promise.all(
                    value.conditions.map(cond => buildCondition(key, cond))
                );
                if (value.mode === 'AND') {
                    where.AND = [...(where.AND || []), ...subConditions];
                } else {
                    where.OR = [...(where.OR || []), ...subConditions];
                }
                continue;
            }

            const built = await buildCondition(key, value); // ✅ await
            mergeBuiltCondition(where, built);
            continue;
        }

        const built = await buildCondition(key, value); // ✅ await
        mergeBuiltCondition(where, built);
    }

    // 🔹 SORTING LOGIC
    let orderBy;

    if (Array.isArray(sortBy)) {
        orderBy = sortBy.map((field, i) => {
            const order =
                Array.isArray(sortOrder)
                    ? (sortOrder[i]?.toString().toLowerCase() === 'desc' ? 'desc' : 'asc')
                    : (typeof sortOrder === 'string' && sortOrder.toLowerCase() === 'desc' ? 'desc' : 'asc');

            if (field.includes(".")) {
                const parts = field.split(".");
                // ✅ Build nested orderBy properly for relations
                let nestedOrder = { [parts[parts.length - 1]]: order };
                for (let j = parts.length - 2; j >= 0; j--) {
                    nestedOrder = { [parts[j]]: nestedOrder };
                }
                return nestedOrder;
            }

            return { [field]: order };
        });
    } else {
        // ✅ FIX: Ensure sortOrder is always lowercase and valid
        const order = (sortOrder?.toString().toLowerCase() === 'desc') ? 'desc' : 'asc';

        if (sortBy && sortBy.includes(".")) {
            const parts = sortBy.split(".");
            // ✅ Build nested orderBy properly
            let nestedOrder = { [parts[parts.length - 1]]: order };
            for (let j = parts.length - 2; j >= 0; j--) {
                nestedOrder = { [parts[j]]: nestedOrder };
            }
            orderBy = nestedOrder;
        } else if (sortBy) {
            orderBy = { [sortBy]: order };
        } else {
            // ✅ Default fallback
            orderBy = { createdAt: 'desc' };
        }
    }

    // ✅ Debug logging
    //console.log("🔍 constructFilter output:");
    //console.log("  sortBy:", sortBy);
    //console.log("  sortOrder:", sortOrder);
    //console.log("  orderBy:", JSON.stringify(orderBy, null, 2));

    return {
        where,
        orderBy,
        skip: (Number(page) - 1) * Number(limit),
        take: Number(limit),
        ...(select ? { select } : {}),
        ...(include ? { include } : {}),
        ...(distinctField ? { distinct: distinctField } : {})
    };
}

const fetchById = ({ table }) => {
    return async (req) => {
        try {
            const lang = resolveLang(req);
            let { id } = req.params;
            if(/^\d+$/.test(id)) id = parseInt(id,10);

            let { select, include , companyId , clientId , roleId, branchId, locationId, bookingBranchId, includeDeleted } = req.body || {};

            const where = { id };

            if (clientId !== undefined && clientId !== null) {
                const fieldNames = await getModelFieldNames(table);
                if (fieldNames.includes('clientId')) {
                    where.clientId = Array.isArray(clientId)
                        ? { in: clientId }
                        : clientId;
                }
            }

            await applyCompanyIdFilter({ table, where, companyId });

            await applyScopedFieldFilter({ table, where, field: 'branchId', value: branchId });
            await applyScopedFieldFilter({ table, where, field: 'locationId', value: locationId });
            await applyScopedFieldFilter({ table, where, field: 'bookingBranchId', value: bookingBranchId });

            // ✅ NEW: Handle alias and role-based filtering for MST_GBL_GeneralCode
            if (table === 'MST_GBL_GeneralCode') {
                // Extract companyId from array if needed
                const targetCompanyId = Array.isArray(companyId)
                    ? companyId.find(id => id && String(id).trim() !== "")
                    : companyId;

                // Extract clientId from array if needed
                const targetClientId = Array.isArray(clientId)
                    ? clientId.find(id => id && id !== 1000)
                    : clientId;

                if (!where.AND) where.AND = [];

                // ✅ Show: Super Admin data (1000) + Client's own data + Data with alias
                // ✅ Role-based filtering (only applies to aliased data)
                if (roleId && targetCompanyId) {
                    where.AND.push({
                        OR: [
                            // Super Admin data (no role restriction)
                            { clientId: 1000 },
                            // Client's own data (no role restriction)
                            ...(targetClientId ? [{ clientId: targetClientId }] : []),
                            // Aliased data with role filtering
                            {
                                clientWiseGeneralCode: {
                                    some: {
                                        companyId: targetCompanyId,
                                        ...(targetClientId && { clientId: targetClientId }),
                                        OR: [
                                            // No roles defined (show to all)
                                            { clientWiseRole: { none: {} } },
                                            // Has matching role
                                            { clientWiseRole: { some: { roleId: roleId } } }
                                        ]
                                    }
                                }
                            }
                        ]
                    });
                }

                // ✅ Handle select vs include conflict (Prisma restriction)
                if (!select) {
                    // No select specified - use include
                    if (!include) include = {};
                    include.clientWiseGeneralCode = {
                        where: {
                            ...(targetCompanyId && { companyId: targetCompanyId }),
                            ...(targetClientId && { clientId: targetClientId })
                        },
                        include: {
                            clientWiseRole: {
                                include: {
                                    role: true
                                }
                            }
                        }
                    };
                } else {
                    // Select is being used - add clientWiseGeneralCode to select
                    if (typeof select === 'object' && !Array.isArray(select)) {
                        select.clientWiseGeneralCode = {
                            where: {
                                ...(targetCompanyId && { companyId: targetCompanyId }),
                                ...(targetClientId && { clientId: targetClientId })
                            },
                            select: {
                                id: true,
                                companyId: true,
                                clientId: true,
                                clientWiseRole: {
                                    select: {
                                        id: true,
                                        roleId: true,
                                        role: {
                                            select: {
                                                id: true,
                                                roleName: true,
                                                code: true
                                            }
                                        }
                                    }
                                }
                            }
                        };
                    }
                }
            }

            ({ select, include } = applyGeoClientWiseInclude({
                table,
                companyId,
                clientId,
                select,
                include
            }));

            if (select) {
                select = await sanitizeSelectForModel(table, select);
            }
            if (include) {
                include = await sanitizeIncludeForModel(table, include);
            }

            await applyDefaultNotDeletedFilter({ table, where, includeDeleted });

            if (select && include) {
                select = {
                    ...select,
                    ...include
                };
                include = undefined;
            }

            const query = { where, ...(select ? { select } : {}), ...(include ? { include } : {}) };
            let data = await getPrismaModel(prisma, table).findFirst(query);

            if (!data) throw AppError.notFound(getLabel(lang, Label.DATA_NOT_FOUND));

            if (table === 'MST_GBL_Menu') {
                const menuTranslations = await prisma.MST_GBL_Translation.findMany({
                    where: {
                        entityType: 'MENU',
                        entityId: data.id,
                    },
                    select: {
                        languageCode: true,
                        value: true,
                    }
                });

                // Add translations as object: { hi: "डैशबोर्ड", fr: "Tableau de bord" }
                data.translations = menuTranslations.reduce((acc, tr) => {
                    acc[tr.languageCode] = tr.value;
                    return acc;
                }, {});
            }

            const translated = await getTranslatedFields({ table, entityId: data.id, languageCode: resolveLang(req) });
            Object.assign(data, translated);

            if (data) {
                if (table === 'MST_FLT_Item_Work_Group') {
                    const val = data.itemWorkGroupName || data.itemWorkGroup?.codeValue || data.name || null;
                    data.itemWorkGroupName = val;
                    data.name = val;
                } else if (table === 'MST_FLT_Item_Work_Sub_Group') {
                    const subVal = data.itemWorkSubGroupName || data.itemWorkSubGroup?.codeValue || data.name || null;
                    data.itemWorkSubGroupName = subVal;
                    data.name = subVal;
                    if (data.itemWorkGroupMaster) {
                        const grpVal = data.itemWorkGroupMaster.itemWorkGroupName || data.itemWorkGroupMaster.itemWorkGroup?.codeValue || data.itemWorkGroupMaster.name || null;
                        data.itemWorkGroupMaster.itemWorkGroupName = grpVal;
                        data.itemWorkGroupMaster.name = grpVal;
                    }
                }
                data = formatAndCleanRecord(data);
            }

            return { message:"Data Get Successfully", data:{ data } };
        } catch (error) {
            const lang = resolveLang(req);
            commonErrorHandler(error, table, 'FetchById', lang, getLabel);
        }
    };
};

const fetchAllData = ({ table, fieldsToTranslate = ['name', 'continent', 'currency'] }) => {
    return async (req) => {
        try {

            const { clientId, companyId, branchId, locationId, bookingBranchId, Excel, Csv, Pdf , roleId, includeDeleted } = req.body;
            const isExport = Boolean(Excel || Csv || Pdf);
            const page = isExport ? 1 : (req.body.page || 1);
            const limit = isExport ? DEFAULT_EXPORT_LIMIT : (req.body.limit || 150);
            const skip = isExport ? 0 : (Number(page) - 1) * Number(limit);

            if (isExport) {
                req.body.page = 1;
                req.body.limit = DEFAULT_EXPORT_LIMIT;
            }

            // Construct filters
            const filterOptions = await constructFilter(req.body || {}, table);
            let { where, orderBy, include, select, distinct } = filterOptions;

            // Handle clientId filtering
            if (clientId !== undefined && clientId !== null) {
                const fieldNames = await getModelFieldNames(table);
                if (fieldNames.includes('clientId')) {
                    where.clientId = Array.isArray(clientId) ? { in: clientId } : clientId;
                }
            }

            if (req.body._rawWhere) {
                const { OR, AND, ...rest } = req.body._rawWhere;
                if (OR) where.OR = OR;
                if (AND) {
                    if (!where.AND) where.AND = [];
                    where.AND.push(...AND);
                }
                Object.assign(where, rest);
            }

            await applyCompanyIdFilter({ table, where, companyId });

            await applyScopedFieldFilter({ table, where, field: 'locationId', value: locationId });
            await applyScopedFieldFilter({ table, where, field: 'bookingBranchId', value: bookingBranchId });
            await applyScopedFieldFilter({ table, where, field: 'branchId', value: branchId });

            // ✅ NEW: Handle alias and role-based filtering for MST_GBL_GeneralCode
            if (table === 'MST_GBL_GeneralCode') {
                // Extract companyId from array if needed
                const targetCompanyId = Array.isArray(companyId)
                    ? companyId.find(id => id && String(id).trim() !== "")
                    : companyId;

                // Extract clientId from array if needed
                const targetClientId = Array.isArray(clientId)
                    ? clientId.find(id => id && id !== 1000)
                    : clientId;

                if (!where.AND) where.AND = [];

                // ✅ Show: Super Admin data (1000) + Client's own data + Data with alias
                // ✅ Role-based filtering (only applies to aliased data)
                if (roleId && targetCompanyId) {
                    where.AND.push({
                        OR: [
                            // Super Admin data (no role restriction)
                            { clientId: 1000 },
                            // Client's own data (no role restriction)
                            ...(targetClientId ? [{ clientId: targetClientId }] : []),
                            // Aliased data with role filtering
                            {
                                clientWiseGeneralCode: {
                                    some: {
                                        companyId: targetCompanyId,
                                        ...(targetClientId && { clientId: targetClientId }),
                                        OR: [
                                            // No roles defined (show to all)
                                            { clientWiseRole: { none: {} } },
                                            // Has matching role
                                            { clientWiseRole: { some: { roleId: roleId } } }
                                        ]
                                    }
                                }
                            }
                        ]
                    });
                }

                // ✅ Handle select vs include conflict (Prisma restriction)
                if (!select) {
                    // No select specified - use include
                    if (!include) include = {};
                    include.clientWiseGeneralCode = {
                        where: {
                            ...(targetCompanyId && { companyId: targetCompanyId }),
                            ...(targetClientId && { clientId: targetClientId })
                        },
                        include: {
                            clientWiseRole: {
                                include: {
                                    role: true
                                }
                            }
                        }
                    };
                } else {
                    // Select is being used - add clientWiseGeneralCode to select
                    if (typeof select === 'object' && !Array.isArray(select)) {
                        select.clientWiseGeneralCode = {
                            where: {
                                ...(targetCompanyId && { companyId: targetCompanyId }),
                                ...(targetClientId && { clientId: targetClientId })
                            },
                            select: {
                                id: true,
                                companyId: true,
                                clientId: true,
                                clientWiseRole: {
                                    select: {
                                        id: true,
                                        roleId: true,
                                        role: {
                                            select: {
                                                id: true,
                                                roleName: true,
                                                code: true
                                            }
                                        }
                                    }
                                }
                            }
                        };
                    }
                }
            }

            ({ select, include } = applyGeoClientWiseInclude({
                table,
                companyId,
                clientId,
                select,
                include
            }));

            if (select && Object.keys(select).length > 0) {
                select = await sanitizeSelectForModel(table, select);
                include = undefined;
            } else {
                select = undefined;
                if (include) {
                    include = await sanitizeIncludeForModel(table, include);
                }
            }

            await applyDefaultNotDeletedFilter({ table, where, includeDeleted });

            req._masterCreatorWhere = where;

            let data, totalRecords;

            // ✅ Enhanced debug logging
            //console.log("📊 Query Details:");
            //console.log("  Table:", table);
            //console.log("  Where:", JSON.stringify(where, null, 2));
            //console.log("  OrderBy:", JSON.stringify(orderBy, null, 2));
            //console.log("  Skip:", skip, "Take:", Number(limit));

            // If distinct query is needed
            if (distinct) {
                const distinctFields = Array.isArray(distinct) ? distinct : [distinct];
                data = await getPrismaModel(prisma, table).findMany({
                    distinct: distinctFields,
                    select: select || Object.fromEntries(distinctFields.map(f => [f, true])),
                    where,
                    orderBy,
                    include,
                });

                totalRecords = data.length;
            } else {
                // ✅ Ensure orderBy is not undefined
                if (!orderBy || Object.keys(orderBy).length === 0) {
                    orderBy = { createdAt: 'desc' };
                }

                // Otherwise, perform normal query with pagination
                [data, totalRecords] = await Promise.all([
                    getPrismaModel(prisma, table).findMany({
                        skip,
                        take: Number(limit),
                        where,
                        orderBy,
                        include,
                        select,
                    }),
                    getPrismaModel(prisma, table).count({ where })
                ]);
            }

            // ✅ Verify sorting in results
            if (data.length > 0) {
                const sortField = typeof req.body.sortBy === 'string' ? req.body.sortBy : 'createdAt';
                //console.log("🔍 First 3 values:", data.slice(0, 3).map(d => d[sortField]));
                //console.log("🔍 Last 3 values:", data.slice(-3).map(d => d[sortField]));
            }

            if (table === 'MST_GBL_Menu' && data.length > 0) {
                // translations not needed in search list — skipped intentionally
            }

            // Handle translations if needed
            const languageCode = resolveLang(req);
            if (languageCode && languageCode !== 'en' && fieldsToTranslate.length) {
                const ids = data.map(item => item.id);
                const allTranslations = await prisma.MST_GBL_Translation.findMany({
                    where: { entityType: table, entityId: { in: ids }, languageCode },
                });
                const translationMap = Object.fromEntries(
                    allTranslations.map(tr => [`${tr.entityId}.${tr.key}`, tr.value])
                );

                data.forEach(item => {
                    fieldsToTranslate.forEach(field => {
                        const translated = translationMap[`${item.id}.${field}`];
                        if (translated) item[field] = translated;
                    });
                });
            }

            if (Array.isArray(data) && data.length > 0) {
                if (table === 'MST_FLT_Item_Work_Group') {
                    data.forEach(item => {
                        const val = item.itemWorkGroupName || item.itemWorkGroup?.codeValue || item.name || null;
                        item.itemWorkGroupName = val;
                        item.name = val;
                    });
                } else if (table === 'MST_FLT_Item_Work_Sub_Group') {
                    data.forEach(item => {
                        const subVal = item.itemWorkSubGroupName || item.itemWorkSubGroup?.codeValue || item.name || null;
                        item.itemWorkSubGroupName = subVal;
                        item.name = subVal;
                        if (item.itemWorkGroupMaster) {
                            const grpVal = item.itemWorkGroupMaster.itemWorkGroupName || item.itemWorkGroupMaster.itemWorkGroup?.codeValue || item.itemWorkGroupMaster.name || null;
                            item.itemWorkGroupMaster.itemWorkGroupName = grpVal;
                            item.itemWorkGroupMaster.name = grpVal;
                        }
                    });
                }
                data = formatAndCleanRecord(data);
            }

            if (Excel) return exportTableReport({ format: 'excel', data, req, table });
            if (Csv) return exportTableReport({ format: 'csv', data, req, table });
            if (Pdf) return exportTableReport({ format: 'pdf', data, req, table });

            return {
                message:"Data loaded",
                data:{
                    data,
                    totalRecords,
                    totalPages: Math.ceil(totalRecords / Number(limit)),
                    currentPage: Number(page)
                }
            };
        } catch (error) {
            const lang = resolveLang(req);
            commonErrorHandler(error, table, 'FetchAllData', lang, getLabel);
        }
    };
};

const addData = ({ table }) => {
    return async (req) => {
        const lang = resolveLang(req);
        try {
            req.body.createdBy = req.user?.name || "System";
            req.body.clientId = req.user?.clientId ?? 1000;
            req.body.createdByRole = req.user?.role;
            req.body.createdById = req.user?.id;

            const {translations, ...mainData} = req.body;
            let requestedCompanyIds = [];

            // Auto-generate codes based on table
            const tableCodeMap = {
                'MST_OPS_GHU': ['GHU', 'code' , true , true],
                'MST_FLT_Equipment': ['EQP', 'code',true , true],
                'MST_GBL_Role': ['R', 'code' , true , true],
                'MST_FLT_Oem': ['OEM', 'code', true,true],
                'MST_INV_Item': ['ITEM', 'itemId' , true , true],
                'MST_CC_BillingParty': ['BP', 'code',true,true],
                'MST_INV_Item_Group': ['IG', 'itemGroupCode',true ,true],
                'MST_INV_Item_Sub_Group': ['ISG', 'itemSubGroupCode',true ,true],
                'MST_OPS_Instruction': ['INST', 'code', true,true],
                'MST_GBL_Department': ['DEPT', 'code',true ,true],
                'MST_FLT_Driver' : ['DRIVER', 'code' , true , true],
                'MST_OPS_Consignor_Consignee':[ 'CNS', 'code' , true , true],
                'MST_OPS_Process': ['PROC', 'code', true , true],
                'MST_OPS_SubProcess': ['SUBPROC', 'code', true , true],
                'MST_ADM_Employee':['EMP','employeeCode',true,true]
            };

            if (table in tableCodeMap) {
                const [prefix, field, nameCode] = tableCodeMap[table];
                mainData[field] = await commonUtil.autoGenerateCode(table, prefix, field, req.user?.clientId ?? 1000 , req.body.companyId);
                if (nameCode) mainData.nameCode = mainData.name + " (" + mainData[field] + ")";
            }
            if (table === 'MST_OPS_GHU') {
                if (mainData.internalLength > mainData.externalLength || mainData.internalWidth > mainData.externalWidth || mainData.internalHeight > mainData.externalHeight)
                    throw AppError.badRequest(getLabel(lang, Label.INVALID_GHU_DIMENSIONS));
                if (mainData.tareWeight > mainData.maxWeight) throw AppError.badRequest(getLabel(lang, Label.INVALID_GHU_WEIGHT));
                mainData.nameCode = mainData.name + " (" + mainData.code + ")";
            }

            if(table === 'MST_ADM_Employee'){
                mainData.nameCode = mainData.fullName + " (" + mainData.employeeCode + ")";
            }

            if (table === 'MST_INV_Item') {
                mainData.nameCode = mainData.itemName + " (" + mainData.itemId + ")";

            }else if (table === 'MST_INV_Item_Group') {
                mainData.nameCode = mainData.itemGroupName + " (" + mainData.itemGroupCode + ")";

            }else if (table === 'MST_INV_Item_Sub_Group') {
                mainData.nameCode = mainData.itemSubGroupName + " (" + mainData.itemSubGroupCode + ")";
            }
            else if (table === 'MST_GBL_Role') {
                mainData.nameCode = mainData.roleName + " (" + mainData.code + ")";
            }else if (table === 'MST_ADM_Branch') {
                mainData.nameCode = mainData.branchName + " (" + mainData.branchCode + ")";
            }

            const result = await prisma.$transaction(async (tx) => {
                const createdRecord = await getPrismaModel(tx, table).create({data: mainData});

                if (table === 'MST_ADM_User' && requestedCompanyIds.length > 0) {
                    const userCompanyData = requestedCompanyIds.map(companyId => ({
                        userId: createdRecord.id,
                        companyId,
                        clientId: req.user?.clientId ?? 1000,
                        createdByRole: req.user?.role,
                        createdById: req.user?.id,
                        createdBy: req.user?.name || "System"
                    }));
                    await tx.MST_ADM_User_Company.createMany({data: userCompanyData, skipDuplicates: true});
                }

                if (translations) {
                    const newTranslations = translations.map(tr => ({
                        ...tr,
                        entityType: table,
                        entityId: createdRecord.id,
                        clientId: req.user?.clientId ?? 1000,
                        createdBy: req.user?.name || "System",
                        createdByRole: req.user?.role,
                        createdById: req.user?.id
                    }));
                    await tx.MST_GBL_Translation.createMany({data: newTranslations});
                }

                return createdRecord;
            });

            return {message: "Data Create Successfully", data: result};

        } catch (error) {
            const lang = resolveLang(req);
            commonErrorHandler(error, table, 'AddData', lang, getLabel);
        }
    }
};

const updateData = ({ table }) => {
    return async (req) => {
        try {
            if(req.body.id){
                delete req.body.id;
            }
            const lang = resolveLang(req);
            let { id } = req.params;
            if (/^\d+$/.test(id)) id = parseInt(id, 10);

            const existing = await getPrismaModel(prisma, table).findUnique({ where: { id } });
            if (!existing) throw AppError.notFound(getLabel(lang, Label.DATA_NOT_FOUND));

            if(!(req.body && req.body.allowed)){
                if (existing.clientId !== req.user.clientId) throw AppError.forbidden(getLabel(lang, Label.UNAUTHORIZED_UPDATE));
            }

            if(req.body && req.body.allowed){
                delete req.body.allowed;
            }

            await createLog({ table })(req);

            const { translations, companyIds = [], ...mainData } = req.body;
            const hasMainUpdate = Object.keys(mainData).length > 0;

            const result = await prisma.$transaction(async (tx) => {
                let updated = existing;

                if (hasMainUpdate) {
                    mainData.updateBy = req.user?.name || 'System';
                    mainData.updateAt = new Date();

                    if(existing.name && existing.code){
                        mainData.nameCode = mainData.name + " (" + existing.code + ")";
                    }

                    if(table === 'MST_ADM_Employee'){
                        mainData.nameCode = mainData.fullName + " (" + existing.employeeCode + ")";
                    }

                    if (table === 'MST_INV_Item') {
                        mainData.nameCode = mainData.itemName + " (" + existing.itemId + ")";

                    }else if (table === 'MST_INV_Item_Group') {
                        mainData.nameCode = mainData.itemGroupName + " (" + existing.itemGroupCode + ")";

                    }else if (table === 'MST_INV_Item_Sub_Group') {
                        mainData.nameCode = mainData.itemSubGroupName + " (" + existing.itemSubGroupCode + ")";
                    }
                    else if (table === 'MST_GBL_Role') {
                        mainData.nameCode = mainData.roleName + " (" + existing.code + ")";
                    }else if (table === 'MST_ADM_Branch') {
                        mainData.nameCode = mainData.branchName + " (" + (mainData.branchCode || existing.branchCode) + ")";
                    }

                    updated = await getPrismaModel(tx, table).update({ where: { id }, data: mainData });
                }

                if (translations) {
                    await tx.MST_GBL_Translation.deleteMany({ where: { entityType: table, entityId: id } });
                    const newTranslations = translations.map(tr => ({
                        ...tr,
                        entityType: table,
                        entityId: id,
                        clientId: req.user?.clientId ?? 1000,
                        createdBy: req.user?.name || "System",
                        createdByRole: req.user?.role,
                        createdById: req.user?.id,
                    }));
                    await tx.MST_GBL_Translation.createMany({ data: newTranslations });
                }

                if (table === 'MST_ADM_User' && companyIds.length > 0) {
                    const companies = await tx.MST_ADM_Company.findMany({
                        where: { id: { in: companyIds } },
                        select: { id: true },
                    });
                    if (companies.length !== companyIds.length) throw AppError.notFound(getLabel(lang, Label.COMPANY_NOT_FOUND));

                    const mappings = companyIds.map(companyId => ({
                        userId: id,
                        companyId,
                        clientId: req.user?.clientId ?? 1000,
                        createdByRole: req.user?.role,
                        createdById: req.user?.id,
                        createdBy: req.user?.name || "System",
                    }));

                    await tx.MST_ADM_User_Company.deleteMany({ where: { userId: id } });
                    await tx.MST_ADM_User_Company.createMany({ data: mappings, skipDuplicates: true });
                }

                return updated;
            });

            return { message: "Data Update Successfully", data: result };

        } catch (error) {
            const lang = resolveLang(req);
            commonErrorHandler(error, table, 'UpdateData', lang, getLabel);
        }
    };
};

const createLog = ({ table }) => {
    return async (req) => {
        let { id } = req.params;
        if (/^\d+$/.test(id)) id = parseInt(id, 10);

        const newData = req.body;

        // 1️⃣ Fetch old record
        const oldData = await getPrismaModel(prisma, table).findUnique({ where: { id } });
        const logs = [];

        // 2️⃣ Fetch ChangeLogConfig for this table if available
        let config = null;
        if (prisma.CFG_Audit_Log_Config) {
            config = await prisma.CFG_Audit_Log_Config.findFirst({
                where: { tableName: TableName }
            });
        }

        // Extract fields from config
        let configuredFields = null;
        if (config?.logFields && Array.isArray(config.logFields)) {
            configuredFields = config.logFields.map(f => f.field);
            // ["accountHead.headName", "accountGroup.groupName", "branch.nameCode"]
        }

        // Helper: Get nested value from dot-notation
        const getNested = (obj, path) => {
            return path.split(".").reduce((acc, key) => acc?.[key], obj);
        };

        // Helper: Set nested value for logging pretty fieldName output
        const getTopLevelKey = (field) => field.split(".")[0];

        // 3️⃣ Logging Logic
        if (configuredFields?.length) {
            // 🔥 CONFIG MODE → Only compare configured fields
            for (const field of configuredFields) {
                const oldValue = getNested(oldData, field);
                const newValue = getNested(newData, field);

                if (JSON.stringify(oldValue) !== JSON.stringify(newValue)) {
                    logs.push({
                        moduleName: table,
                        screenName: table,
                        changeSource: "API",
                        recordId: id,
                        fieldName: field,          // dot notation kept
                        oldValue,
                        newValue,
                        changedBy: req.user?.name || "System",
                        clientId: req.user?.clientId || null,
                        changedAt: new Date(),
                        createdByRole: req.user?.role,
                        createdById: req.user?.id,
                    });
                }
            }
        } else {
            // 🔄 NO CONFIG → Do your existing full comparison
            for (const key of Object.keys(newData)) {
                const oldValue = oldData[key];
                const newValue = newData[key];

                if (Array.isArray(newValue) && Array.isArray(oldValue)) {
                    newValue.forEach((item, index) => {
                        const oldItem = oldValue[index] || {};
                        Object.keys(item).forEach(field => {
                            if (item[field] !== oldItem[field]) {
                                logs.push({
                                    moduleName: table,
                                    screenName: table,
                                    changeSource: "API",
                                    recordId: id,
                                    fieldName: field,
                                    oldValue: oldItem[field],
                                    newValue: item[field],
                                    changedBy: req.user?.name || "System",
                                    clientId: req.user?.clientId || null,
                                    changedAt: new Date(),
                                    createdByRole: req.user?.role,
                                    createdById: req.user?.id,
                                });
                            }
                        });
                    });
                } else if (JSON.stringify(oldValue) !== JSON.stringify(newValue)) {
                    logs.push({
                        moduleName: table,
                        screenName: table,
                        changeSource: "API",
                        recordId: id,
                        fieldName: key,
                        oldValue,
                        newValue,
                        changedBy: req.user?.name || "System",
                        clientId: req.user?.clientId || null,
                        changedAt: new Date(),
                        createdByRole: req.user?.role,
                        createdById: req.user?.id,
                    });
                }
            }
        }

        // 4️⃣ Create logs if any
        if (logs.length > 0 && prisma.SU_Audit_Log) {
            await prisma.SU_Audit_Log.createMany({ data: logs });
        }
    };
};

const softDeleteData = ({ table, operationName = 'SoftDeleteData' }) => {
    return async (req) => {
        try {
            const lang = resolveLang(req);
            const softDeleteMeta = await getSoftDeleteFieldMeta(table);
            const ids = extractDeleteIds(req);

            if (ids.length === 0) throw AppError.badRequest(getLabel(lang, Label.INVALID_ID_LIST));

            if (!softDeleteMeta.hasDeleted) {
                throw AppError.badRequest(`${table} does not support soft delete yet`);
            }

            const existingWhere = await applyDefaultNotDeletedFilter({
                table,
                where: { id: { in: ids } }
            });

            const existingRecords = await getPrismaModel(prisma, table).findMany({
                where: existingWhere,
                select: { id: true, clientId: true },
            });

            if (existingRecords.length === 0) throw AppError.notFound(getLabel(lang, Label.DATA_NOT_FOUND));

            if (!(table === "Client" && req.user.role === "Super Admin")) {
                const unauthorized = existingRecords.find(rec => rec.clientId !== req.user.clientId);
                if (unauthorized) throw AppError.forbidden(getLabel(lang, Label.UNAUTHORIZED_DELETE));
            }

            const data = { deleted: true };

            if (softDeleteMeta.hasDeletedBy) {
                data.deletedBy = req.user?.name || "System";
            }

            if (softDeleteMeta.hasDeletedAt) {
                data.deletedAt = new Date();
            }

            if (softDeleteMeta.hasIsActive) {
                data.isActive = false;
            }

            if (softDeleteMeta.hasActive) {
                data.active = false;
            }

            const result = await getPrismaModel(prisma, table).updateMany({
                where: existingWhere,
                data
            });

            return { message: "Data Deleted Successfully", data: result };

        } catch (error) {
            const lang = resolveLang(req);
            commonErrorHandler(error, table, operationName, lang, getLabel);
        }
    };
};

const deleteData = ({ table }) => softDeleteData({ table, operationName: 'DeleteData' });

module.exports = (config) => ({
    fetchAllData: fetchAllData(config),
    fetchById: fetchById(config),
    addData: addData(config),
    deleteData: deleteData(config),
    updateData: updateData(config),
    createLog: createLog(config),
    softDeleteData: softDeleteData(config)
});






