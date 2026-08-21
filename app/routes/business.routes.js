const attendanceController = require('../modules/operation/attendance/attendance.controller');
const locationController = require('../modules/operation/location/location.controller');
const workRequestController = require('../modules/operation/workRequest/workRequest.controller');
const incidentController = require('../modules/operation/incident/incident.controller');
const logisticsController = require('../modules/operation/logistics/logistics.controller');
const workItemSkillMappingController = require('../modules/masterData/fleet/workItemSkillMapping/workItemSkillMapping.controller');
const workItemDetailSkillMappingController = require('../modules/masterData/fleet/workItemDetailSkillMapping/workItemDetailSkillMapping.controller');

module.exports = (app) => {
    app.use('/attendance', attendanceController);
    app.use('/location', locationController);
    app.use('/work-request', workRequestController);
    app.use('/incident', incidentController);
    app.use('/logistics', logisticsController);
    app.use('/workItemSkillMapping', workItemSkillMappingController);
    app.use('/workItemDetailSkillMapping', workItemDetailSkillMappingController);
};
