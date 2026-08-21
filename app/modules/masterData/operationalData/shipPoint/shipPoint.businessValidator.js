'use strict';

const commonUtil = require('../../../../shared/helpers/commonUtil');

const ShipPointPrefix = 'SHIP';

function isBlank(value) {
    return value === undefined || value === null || value === '';
}

async function validateShipPointBusinessRows(rows, context, db, options = {}) {
    if (!rows?.length) return [];
    const results = [];

    const clientId = context?.clientId;
    const companyId = context?.companyId;

    const clientWhere = clientId === 1000
        ? { clientId }
        : { clientId: { in: [clientId, 1000] } };

    for (const row of rows) {
        const data = row.data || {};
        const payload = { ...data };
        const errors = [];
        const nameParts = [payload.additionalName, payload.city, payload.postalCode]
            .filter((part) => !isBlank(part));

        payload.name = nameParts.join(' - ');

        if (isBlank(payload.name)) {
            errors.push('Name could not be generated — Additional Name, City, and Postal Code are all missing');
        } else if (options.checkDuplicate !== false) {
            const existing = await db.MST_OPS_ShipPoint.findFirst({
                where: {
                    deleted: false,
                    name: payload.name,
                    ...clientWhere,
                    companyId
                }
            });

            if (existing) {
                errors.push(`Shippoint name already exists in the system`);
            }
        }

        if (!errors.length && options.autoGenerateCode !== false) {
            payload.code = await commonUtil.autoGenerateCode(
                'MST_OPS_ShipPoint',
                ShipPointPrefix,
                'code',
                clientId,
                companyId,
            );

            payload.nameCode = `${payload.name} (${payload.code})`;
        }

        results.push({
            rowIndex: row.rowIndex,
            errors,
            proceedData: errors.length ? null : payload
        });
    }
    return results;
}

module.exports = {
    validateShipPointBusinessRows
};