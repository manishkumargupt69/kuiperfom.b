const router = require('express').Router();
const {requestHandler} = require("../../../../shared/http/reqHandler");
const authService = require("../../../../auth/auth.service");

const {
    fetchAllData,
    fetchById,
    addData,
    updateData,
    deleteData
} = require("../../../../shared/helpers/masterCreator")({table: 'MST_GBL_Translation'})


router.all('*', authService.validate);

router.post('/search-translation', requestHandler(fetchAllData));
router.post('/details-translation/:id', requestHandler(fetchById));
router.post('/add-translation', requestHandler(addData));
router.put('/update-translation/:id', requestHandler(updateData));
router.delete('/delete-translation/:id', requestHandler(deleteData));

module.exports = router;

