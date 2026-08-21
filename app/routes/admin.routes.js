const userController = require('../modules/masterData/admin/user/user.controller');
const cityController = require('../modules/masterData/admin/Geo/city/city.controller');
const stateController = require('../modules/masterData/admin/Geo/state/state.controller');
const companyController = require('../modules/masterData/admin/company/company.controller');
const countryController = require('../modules/masterData/admin/Geo/country/country.controller');
const roleComponentController = require('../modules/masterData/admin/roleComponent/roleComponent.controller');
const employeeController = require('../modules/masterData/admin/employee/employee.controller');
const prefixController = require('../modules/masterData/admin/prefix/prefix.controller');
const locationController = require('../modules/masterData/admin/location/location.controller');

module.exports = (app) => {
    app.use('/user', userController);
    app.use('/city', cityController);
    app.use('/state', stateController);
    app.use('/company', companyController);
    app.use('/country', countryController);
    app.use('/roleComponent', roleComponentController);
    app.use('/employee', employeeController);
    app.use('/prefix', prefixController);
    app.use('/location', locationController);
};

