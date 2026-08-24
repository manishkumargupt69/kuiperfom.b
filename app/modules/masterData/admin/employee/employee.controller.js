const router = require("express").Router();
const {requestHandler} = require("../../../../shared/http/reqHandler");
const authService = require('../../../../auth/auth.service');
const employeeService = require("./employee.service");


const { fetchAllData , updateData, fetchById } = require("../../../../shared/helpers/masterCreator")({table: 'MST_ADM_Employee'})

router.all("*" , authService.validate);

router.post("/add-employee" , requestHandler(async (req) => {
    req.body.companyId = req.headers['company'];
    req.body.createdBy = req.user?.name || "System";
    req.body.clientId = req.user?.clientId ?? 1000;
    req.body.createdByRole = req.user?.role;
    req.body.createdById = req.user?.id;
    return employeeService.addEmployee(req.body);
}));

router.post('/search-employee', (req, res, next) => {
    if(req.user.role !== "Super Admin"){
        req.body.clientId = req.user.clientId;
        req.body.companyId = req.headers['company'];
    }
    return requestHandler(fetchAllData)(req, res, next);
});

router.put('/update-employee/:id', requestHandler(async (req) => {
    req.body.companyId = req.headers['company'];
    req.body.clientId = req.user?.clientId ?? 1000;
    req.body.updateBy = req.user?.name || "System";
    return employeeService.updateEmployee(req.body, req.params.id);
}));

router.post('/details-employee/:id',   (req, res, next) => {
    if(req.user.role !== "Super Admin"){
        req.body.clientId = req.user.clientId;
        req.body.companyId = req.headers['company'];
    }
    return requestHandler(fetchById)(req, res, next);
});

router.delete('/delete-employee/:id', requestHandler(async (req) => {
    return employeeService.deleteEmployee({
        id: req.params.id,
        clientId: req.user?.clientId ?? 1000,
        companyId: req.headers['company'],
        deletedBy: req.user?.name || "System",
        deletedById: req.user?.id || null,
        isSuperAdmin: req.user?.role === "Super Admin",
    });
}));

module.exports = router;
