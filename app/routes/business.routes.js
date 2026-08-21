const attendanceController = require('../modules/operation/attendance/attendance.controller');
const locationController = require('../modules/operation/location/location.controller');
const workRequestController = require('../modules/operation/workRequest/workRequest.controller');
const incidentController = require('../modules/operation/incident/incident.controller');
const logisticsController = require('../modules/operation/logistics/logistics.controller');
const workItemSkillMappingController = require('../modules/masterData/fleet/workItemSkillMapping/workItemSkillMapping.controller');
const workItemDetailSkillMappingController = require('../modules/masterData/fleet/workItemDetailSkillMapping/workItemDetailSkillMapping.controller');
const accountHeadController = require('../modules/masterData/account/accountHead/accountHead.controller');
const accountGroupController = require('../modules/masterData/account/accountGroup/accountGroup.controller');
const accountSubGroupController = require('../modules/masterData/account/accountSubGroup/accountSubGroup.controller');
const accountMasterController = require('../modules/masterData/account/accountMaster/accountMaster.controller');
const accountLedgerController = require('../modules/masterData/account/accountLedger/accountLedger.controller');
const accountLedgerConfigurationController = require('../modules/masterData/account/accountLedgerConfiguration/ledgerConfiguration.controller');

module.exports = (app) => {
    app.use('/attendance', attendanceController);
    app.use('/location', locationController);
    app.use('/work-request', workRequestController);
    app.use('/incident', incidentController);
    app.use('/logistics', logisticsController);
    app.use('/workItemSkillMapping', workItemSkillMappingController);
    app.use('/workItemDetailSkillMapping', workItemDetailSkillMappingController);
    app.use('/accountHead', accountHeadController);
    app.use('/accountGroup', accountGroupController);
    app.use('/accountSubGroup', accountSubGroupController);
    app.use('/accountMaster', accountMasterController);
    app.use('/accountLedger', accountLedgerController);
    app.use('/ledgerConfiguration', accountLedgerConfigurationController);
};
