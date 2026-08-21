const clientController = require('../modules/masterData/global/client/client.controller');
const quickController = require('../modules/masterData/global/quickCode/quickCode.controller');
const codeTypeController = require('../modules/masterData/global/codeType/codeType.controller');
const roleController = require('../modules/masterData/global/role/role.controller');
const componentController = require('../modules/masterData/global/component/component.controller');
const componentDefaultPermissionController = require('../modules/masterData/global/menuPermission/menuPermission.controller');
const departmentController = require('../modules/masterData/global/department/department.controller');
const itemWorkGroupController = require('../modules/masterData/fleet/itemWorkGroup/itemWorkGroup.controller');
const itemWorkSubGroupController = require('../modules/masterData/fleet/itemWorkSubGroup/itemWorkSubGroup.controller');
const itemController = require('../modules/masterData/inventory/item/item.controller');
const systemLevelController = require('../modules/masterData/configuration/systemLevel/systemLevel.controller');
const financialYearController = require('../modules/masterData/configuration/financialYear/financialYear.controller');
const tableSettingController = require('../modules/masterData/configuration/tableSetting/tableSetting.controller');
const postalCodeController = require('../modules/masterData/operationalData/geo/postalCode/postalCode.controller');
const documentTypeController = require('../modules/masterData/admin/documentType/documentType.controller');

module.exports = (app) => {
    app.use('/client', clientController);
    app.use('/quick', quickController);
    app.use('/codeType', codeTypeController);
    app.use('/role', roleController);
    app.use('/component', componentController);
    app.use('/componentDefaultPermission', componentDefaultPermissionController);
    app.use('/department', departmentController);
    app.use('/itemWorkGroup', itemWorkGroupController);
    app.use('/itemWorkSubGroup', itemWorkSubGroupController);
    app.use('/item', itemController);
    app.use('/systemLevel', systemLevelController);
    app.use('/financialYear', financialYearController);
    app.use('/tableSetting', tableSettingController);
    app.use('/postalCode', postalCodeController);
    app.use('/documentType', documentTypeController);
};

