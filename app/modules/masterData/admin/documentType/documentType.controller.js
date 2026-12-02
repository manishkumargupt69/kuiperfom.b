const router = require('express').Router();
const { requestHandler } = require("../../../../shared/http/reqHandler");
const authService = require("../../../../auth/auth.service");

const {
    fetchAllData,
    fetchById,
    addData,
    updateData,
    softDeleteData
} = require("../../../../shared/helpers/masterCreator")({ table: 'MST_GBL_DocumentType' });

router.all('*', authService.validate);

router.post('/search-documentType', async (req, res, next) => {
    try {
        if (req.user.role !== "Super Admin") {
            req.body.clientId = req.user.clientId;
            req.body.companyId = req.headers['company'];
        }

        const result = await fetchAllData(req);

        result?.data?.data?.length && result?.data?.data?.forEach(element => {
            element.category.sort((a, b) => a.localeCompare(b));
        });
        
        return res.status(200).json({
            success: true,
            data: result.data,
        });  

    } catch (error) {
        next(error);
    }
});

router.post('/details-documentType/:id', (req, res, next) => {
    if (req.user.role !== "Super Admin") {
        req.body.clientId = req.user.clientId;
        req.body.companyId = req.headers['company'];
    }
    return requestHandler(fetchById)(req, res, next);
});

router.post('/add-documentType', (req, res) => {
    req.body.companyId = req.headers['company'];
    return requestHandler(addData)(req, res);
});

router.put('/update-documentType/:id', requestHandler(updateData));

router.delete('/delete-documentType/:id?', requestHandler(softDeleteData));

module.exports = router;
