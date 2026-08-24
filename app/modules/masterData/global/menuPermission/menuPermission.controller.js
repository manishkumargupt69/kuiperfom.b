const router = require('express').Router();
const {requestHandler} = require("../../../../shared/http/reqHandler");
const authService = require("../../../../auth/auth.service");

const {
    fetchAllData,
    fetchById,
    addData,
    updateData,
    softDeleteData
} = require("../../../../shared/helpers/masterCreator")({table:'MST_GBL_Menu_Permission'})


router.all('*',authService.validate);

router.post('/search-defaultPermission' , requestHandler(fetchAllData));
router.post('/details-defaultPermission/:id' , requestHandler(fetchById));
router.post('/add-defaultPermission', requestHandler(addData));
router.put('/update-defaultPermission/:id',requestHandler(updateData));
router.delete('/delete-defaultPermission/:id?',requestHandler(softDeleteData));


module.exports = router;

