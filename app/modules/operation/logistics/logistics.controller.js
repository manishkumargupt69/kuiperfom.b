const router = require('express').Router();
const { requestHandler, ok, created } = require('../../../shared/http/reqHandler');
const logisticsService = require('./logistics.service');

router.post(
    '/order',
    requestHandler(async (req) => {
        const data = await logisticsService.createPickupDeliveryOrder(req.body);
        return created({ data }, 'Pickup/Delivery order created successfully');
    })
);

router.post(
    '/local-challan',
    requestHandler(async (req) => {
        const data = await logisticsService.createLocalChallan(req.body);
        return created({ data }, 'Local challan created successfully');
    })
);

router.post(
    '/line-challan',
    requestHandler(async (req) => {
        const data = await logisticsService.createLineChallan(req.body);
        return created({ data }, 'Line challan created successfully');
    })
);

router.post(
    '/scan',
    requestHandler(async (req) => {
        const { code } = req.body;
        const data = await logisticsService.scanBarcodeOrQr(code);
        return ok({ data }, 'Scanned barcode details fetched successfully');
    })
);

router.post(
    '/pod-upload',
    requestHandler(async (req) => {
        const { orderId, podUrl } = req.body;
        const data = await logisticsService.uploadPOD(orderId, podUrl);
        return ok({ data }, 'POD uploaded successfully');
    })
);

module.exports = router;
