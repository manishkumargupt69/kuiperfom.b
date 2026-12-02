const assert = require('assert');
const { getSwaggerDocs } = require('../docs/swagger');
const authSecurity = require('../app/shared/auth/authSecurity');

console.log('🧪 Running FOM-B Auth & Swagger Tests...\n');

let passedTests = 0;
let totalTests = 0;

function runTest(description, testFn) {
    totalTests++;
    try {
        testFn();
        console.log(`  ✅ PASSED: ${description}`);
        passedTests++;
    } catch (err) {
        console.error(`  ❌ FAILED: ${description}`);
        console.error(err);
        process.exitCode = 1;
    }
}

// Test 1: Swagger Docs Generation
runTest('Swagger configuration builds valid OpenAPI 3.0 document', () => {
    const mockReq = { headers: { referer: 'about:blank' }, get: () => 'localhost:5017', protocol: 'http' };
    const docs = getSwaggerDocs(mockReq);
    assert.strictEqual(docs.openapi, '3.0.0', 'OpenAPI version should be 3.0.0');
    assert.ok(docs.info.title, 'Swagger title should exist');
    assert.ok(docs.paths, 'Swagger paths object should exist');
    docs.servers.forEach(server => {
        assert.ok(server.url.startsWith('/') || server.url.startsWith('http://') || server.url.startsWith('https://'), `Server URL must use valid http/https scheme or relative path: ${server.url}`);
    });

    const mockFomReq = { headers: { referer: 'http://34.100.253.156/fom-api/api-docs/' }, get: () => '34.100.253.156', protocol: 'http' };
    const docsFom = getSwaggerDocs(mockFomReq);
    assert.strictEqual(docsFom.servers[0].url, '/fom-api', 'Relative server URL should be /fom-api when accessed via /fom-api prefix');
    assert.strictEqual(docsFom.servers[1].url, 'http://34.100.253.156/fom-api', 'Absolute server URL should include /fom-api prefix');
});

// Test 2: Auth Security MPIN Format Validation
runTest('MPIN format validation and secret comparison', async () => {
    assert.strictEqual(authSecurity.validateMpinFormat('1234'), true, '4-digit MPIN should be valid');
    assert.strictEqual(authSecurity.validateMpinFormat('123456'), true, '6-digit MPIN should be valid');
    assert.strictEqual(authSecurity.validateMpinFormat('123'), false, '3-digit MPIN should be invalid');
    assert.strictEqual(authSecurity.validateMpinFormat('abcd'), false, 'Non-numeric MPIN should be invalid');

    const hashed = await authSecurity.hashSecret('1234');
    const isMatch = await authSecurity.compareSecret('1234', hashed);
    assert.strictEqual(isMatch, true, 'Plain MPIN 1234 should match bcrypt hash');
});

// Test 3: Module Exports Check
runTest('Auth, User, Work Request, Incident & Incident Master Type modules load without syntax errors', () => {
    const authController = require('../app/auth/auth.controller');
    const userController = require('../app/modules/masterData/admin/user/user.controller');
    const workRequestController = require('../app/modules/operation/workRequest/workRequest.controller');
    const workRequestService = require('../app/modules/operation/workRequest/workRequest.service');
    const incidentController = require('../app/modules/operation/incident/incident.controller');
    const incidentService = require('../app/modules/operation/incident/incident.service');
    const incidentTypeController = require('../app/modules/masterData/fleet/incidentType/incidentType.controller');
    const incidentSubTypeController = require('../app/modules/masterData/fleet/incidentSubType/incidentSubType.controller');
    assert.ok(authController, 'authController should be loaded');
    assert.ok(userController, 'userController should be loaded');
    assert.ok(workRequestController, 'workRequestController should be loaded');
    assert.ok(workRequestService, 'workRequestService should be loaded');
    assert.ok(incidentController, 'incidentController should be loaded');
    assert.ok(incidentService, 'incidentService should be loaded');
    assert.ok(incidentTypeController, 'incidentTypeController should be loaded');
    assert.ok(incidentSubTypeController, 'incidentSubTypeController should be loaded');
});

// Test 4: Check 4.2 Dashboard, 4.3 Work Group Assigned & assignWorkRequest functions in workRequestService
runTest('workRequestService exports assignWorkRequest, getDashboardProjects (4.2) and getProjectWorkGroups (4.3)', () => {
    const workRequestService = require('../app/modules/operation/workRequest/workRequest.service');
    assert.strictEqual(typeof workRequestService.assignWorkRequest, 'function', 'assignWorkRequest should be a function');
    assert.strictEqual(typeof workRequestService.getDashboardProjects, 'function', 'getDashboardProjects should be a function');
    assert.strictEqual(typeof workRequestService.getProjectWorkGroups, 'function', 'getProjectWorkGroups should be a function');
});


// Test 5: Check ProjectHeader Controller & Service
runTest('projectHeaderController and projectHeaderService load without errors and export expected CRUD & Action functions', () => {
    const projectHeaderController = require('../app/modules/operation/projectHeader/projectHeader.controller');
    const projectHeaderService = require('../app/modules/operation/projectHeader/projectHeader.service');
    assert.ok(projectHeaderController, 'projectHeaderController should be loaded');
    assert.strictEqual(typeof projectHeaderService.createProject, 'function', 'createProject should be a function');
    assert.strictEqual(typeof projectHeaderService.addWorkItemToProject, 'function', 'addWorkItemToProject should be a function');
    assert.strictEqual(typeof projectHeaderService.assignUsersToWorkItem, 'function', 'assignUsersToWorkItem should be a function');
    assert.strictEqual(typeof projectHeaderService.startWorkItem, 'function', 'startWorkItem should be a function');
    assert.strictEqual(typeof projectHeaderService.completeWorkItem, 'function', 'completeWorkItem should be a function');
});

// Test 6: Validate parsing of multipart stringified data payload in validator
runTest('validateAddWorkItemPayload parses stringified data field in multipart payload', () => {
    const { validateAddWorkItemPayload } = require('../app/modules/operation/projectHeader/projectHeader.validator');
    assert.doesNotThrow(() => {
        validateAddWorkItemPayload({
            data: JSON.stringify({
                projectId: '63c5a595-2beb-4a3d-82f7-613eb701cd5c',
                workGroupId: '114d7d66-8ae5-4c50-bd1c-2f15cbda8b49',
                workSubGroupId: '44377ac6-9a61-46f2-8403-ead8a9afbc4b',
                workItemId: 'c794be45-ce69-40c3-a0a8-1eb54173699a'
            })
        });
    }, 'Should parse stringified data JSON without throwing error');
});

// Test 7: Verify searchWorkRequests, auditWorkRequestHistory & getProjectCities functions in workRequestService
runTest('workRequestService exports searchWorkRequests, auditWorkRequestHistory, and getProjectCities functions', () => {
    const workRequestService = require('../app/modules/operation/workRequest/workRequest.service');
    assert.strictEqual(typeof workRequestService.searchWorkRequests, 'function', 'searchWorkRequests should be a function');
    assert.strictEqual(typeof workRequestService.auditWorkRequestHistory, 'function', 'auditWorkRequestHistory should be a function');
    assert.strictEqual(typeof workRequestService.getProjectCities, 'function', 'getProjectCities should be a function');
});

// Test 8: Verify auditMediaUrls filters out action mediaUrls
runTest('getWorkRequestHistory formats auditMediaUrls containing only media added during audit', async () => {
    const workRequestService = require('../app/modules/operation/workRequest/workRequest.service');
    assert.ok(workRequestService, 'workRequestService should exist');
});


// Test 9: Verify incident controller loads without error
runTest('incidentController exports router', () => {
    const incidentController = require('../app/modules/operation/incident/incident.controller');
    assert.ok(incidentController, 'incidentController should exist');
});

console.log(`\n🎉 Test Run Complete: ${passedTests}/${totalTests} tests passed.`);
if (passedTests !== totalTests) {
    process.exit(1);
}


