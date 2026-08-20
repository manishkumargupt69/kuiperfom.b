const { validateCountryBusinessRows } = require("../../masterData/admin/Geo/country/country.businessValidator");
const { validateStateBusinessRows } = require("../../masterData/admin/Geo/state/state.businessValidator");
const { validateCityBusinessRows } = require("../../masterData/admin/Geo/city/city.businessValidator");
const { validateEmployeeBusinessRows } = require("../../masterData/admin/employee/employee.businessValidator");
const { validateDepartmentBusinessRows } = require("../../masterData/global/department/department.businessValidator");
const { validateGeneralCodeBusinessRows } = require("../../masterData/global/quickCode/generalCode.businessValidator");

function normalizeMenuName(value) {

    return String(value || '')
        .trim()
        .toLowerCase()
        .replace(/master|config/gi, '')
        .replace(/\s+/g, '')
        .trim();
}

function getComponentConfigs() {
    return [
        countryConfig,
        cityConfig,
        stateConfig,
        generalCodeConfig,
        departmentConfig,
        employeeConfig,
    ];
}


function resolveByComponentName(componentName) {
    const normalizedComponentName = normalizeMenuName(componentName);
    if (!normalizedComponentName) return null;

    const allConfigs = getComponentConfigs();

    const subMatches = allConfigs.filter((cfg) =>
        normalizeMenuName(cfg.subComponentName) === normalizedComponentName
    );
    if (subMatches.length === 1) return subMatches[0];

    const compMatches = allConfigs.filter((cfg) =>
        normalizeMenuName(cfg.componentName) === normalizedComponentName
    );
    if (compMatches.length === 1) return compMatches[0];

    const subModuleMatches = allConfigs.filter((cfg) =>
        normalizeMenuName(cfg.subModuleName) === normalizedComponentName
    );
    if (subModuleMatches.length === 1) return subModuleMatches[0];

    const allMatches = allConfigs.filter((cfg) =>
        normalizeMenuName(cfg.subComponentName) === normalizedComponentName ||
        normalizeMenuName(cfg.componentName) === normalizedComponentName ||
        normalizeMenuName(cfg.subModuleName) === normalizedComponentName
    );

    if (allMatches.length === 1) return allMatches[0];
    if (allMatches.length === 0) return null;
    return { __ambiguous: true, matches: allMatches };
}


const countryConfig = {
    subComponentName: 'Country',
    table: 'MST_ADM_GEO_Country',
    columns: [
        { header: 'Name', key: 'name', width: 30, type: 'string', sampleValue: 'India', required: true },
        { header: 'Code', key: 'code', width: 10, type: 'string', sampleValue: 'IN', required: true },
        { header: 'Currency', key: 'currency', width: 15, type: 'string', sampleValue: 'INR', required: true },
        { header: 'Calling Code', key: 'callingCode', width: 10, type: 'string', sampleValue: '+91', required: true },
        { header: 'Continent', key: 'continent', width: 15, type: 'string', sampleValue: 'Asia', required: true },
        { header: 'Time Zone', key: 'timezone', width: 20, type: 'string', sampleValue: 'IST', required: true },
        { header: 'Max Mobile Length', key: 'maxMobileLength', width: 15, type: 'int', sampleValue: 10, required: true }
    ],
    proceedFields: ['nameCode'],
    validateRows: (rows, context, prisma) => validateCountryBusinessRows(rows, context, prisma)
};

const stateConfig = {
    subComponentName: 'State',
    table: 'MST_ADM_GEO_State',
    columns: [
        { header: 'Name', key: 'name', width: 30, type: 'string', sampleValue: 'Delhi', required: true },
        { header: 'Code', key: 'code', width: 10, type: 'string', sampleValue: 'DL', required: true },
        { header: 'State Code', key: 'stateCode', width: 10, type: 'string', sampleValue: '07', required: true },
        { header: 'Country Code', key: 'country', width: 20, type: 'string', sampleValue: 'India', required: true },
    ],
    mappings: [
        { field: 'countryId', from: 'country', model: 'MST_ADM_GEO_Country', lookup: 'name', target: 'id', keepCodeField: false }
    ],
    proceedFields: ['nameCode'],
    validateRows: (rows, context, prisma) => validateStateBusinessRows(rows, context, prisma)
};

const cityConfig = {
    subComponentName: 'City',
    table: 'MST_ADM_GEO_City',
    columns: [
        { header: 'Name', key: 'name', width: 30, type: 'string', sampleValue: 'Uttam Nagar', required: true },
        { header: 'State Name', key: 'state', width: 20, type: 'string', sampleValue: 'Delhi (DL)', required: true },
        { header: 'Country Code', key: 'country', width: 20, type: 'string', sampleValue: 'India (IN)', required: true },
        { header: 'Longitude', key: 'longitude', width: 20, type: 'float', sampleValue: 77.05 },
        { header: 'Latitude', key: 'latitude', width: 20, type: 'float', sampleValue: 28.63 },
    ],
    mappings: [
        { field: 'stateId', from: 'state', model: 'MST_ADM_GEO_State', lookup: 'nameCode', target: 'id', keepCodeField: false },
        { field: 'countryId', from: 'country', model: 'MST_ADM_GEO_Country', lookup: 'nameCode', target: 'id', keepCodeField: false },
    ],
    proceedFields: ['cityCode'],
    validateRows: (rows, context, prisma) => validateCityBusinessRows(rows, context, prisma)
};


const employeeConfig = {
    componentName: 'Employee Master',
    table: 'MST_ADM_Employee',
    columns: [
        { header: 'Auto Code Generated', key: 'autoCodeGenerated', width: 20, type: 'boolean', sampleValue: 'No' },
        { header: 'Employee Code', key: 'employeeCode', width: 25, type: 'string', sampleValue: 'EMP-001' },
        { header: 'First Name', key: 'firstName', width: 20, type: 'string', sampleValue: 'John', required: true },
        { header: 'Middle Name', key: 'middleName', width: 20, type: 'string', sampleValue: 'David' },
        { header: 'Last Name', key: 'lastName', width: 20, type: 'string', sampleValue: 'Doe', required: true },
        { header: 'Phone Number', key: 'phoneNumber', width: 20, type: 'string', sampleValue: '9876543210', required: true },
        { header: 'Email', key: 'email', width: 30, type: 'string', sampleValue: 'john.doe@example.com', required: true },
        { header: 'Department', key: 'department', width: 20, type: 'string', sampleValue: 'IT', required: true },
        { header: 'Designation', key: 'designation', width: 20, type: 'string', sampleValue: 'MaintainanceSuperviser', required: true },
        { header: 'Role', key: 'role', width: 20, type: 'string', sampleValue: 'Fleet Mechanic', required: true },
        { header: 'DOJ', key: 'doj', width: 20, type: 'date', sampleValue: '2024-01-01', required: true },
        { header: 'DOB', key: 'dob', width: 20, type: 'date', sampleValue: '1995-05-15', required: true },
    ],
    mappings: [
        { field: 'departmentId', from: 'department', model: 'MST_GBL_Department', lookup: 'name', target: 'id', keepCodeField: false },
        { field: 'designationId', from: 'designation', model: 'MST_GBL_GeneralCode', lookup: 'codeValue', target: 'id', keepCodeField: false, extraWhere: { codeType: { in: ['EMPDesignation'] } } },
        { field: 'roleId', from: 'role', model: 'MST_GBL_Role', lookup: 'roleName', target: 'id', keepCodeField: false },
    ],
    proceedFields: ['fullName', 'nameCode'],
    validateRows: (rows, context, prisma) => validateEmployeeBusinessRows(rows, context, prisma)
};

const departmentConfig = {
    componentName: 'Department Master',
    table: 'MST_GBL_Department',
    columns: [
        { header: 'HOD', key: 'nameCode', width: 30, type: 'string', sampleValue: 'Fleet Operations (DEPT004)' },
        { header: 'Name', key: 'name', width: 20, type: 'string', sampleValue: 'Fleet Operations', required: true },
        { header: 'Description', key: 'description', width: 40, type: 'string', sampleValue: 'Fleet Operations' }
    ],
    proceedFields: ['nameCode'],
    validateRows: (rows, context, prisma) => validateDepartmentBusinessRows(rows, context, prisma)
};


const generalCodeConfig = {
    componentName: 'Quick Code',
    table: 'MST_GBL_GeneralCode',
    columns: [
        { header: 'Code Type', key: 'codeType', width: 30, type: 'string', sampleValue: 'DealerType', required: true },
        { header: 'Code Value', key: 'codeValue', width: 30, type: 'string', sampleValue: 'XYZ Insurance', required: true },
        { header: 'Module Name', key: 'moduleName', width: 20, type: 'string', sampleValue: 'Fleet', required: true },
        { header: 'Description', key: 'description', width: 40, type: 'string', sampleValue: 'Dealer Type Insurance', required: true }
    ],
    validateRows: (rows, context, prisma) => validateGeneralCodeBusinessRows(rows, context, prisma)
};


module.exports = {
    resolveByComponentName
};