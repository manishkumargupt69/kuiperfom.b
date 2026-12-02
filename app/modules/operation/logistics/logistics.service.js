const prisma = require('../../../shared/prisma/prisma');
const AppError = require('../../../shared/errors/AppError');

async function createPickupDeliveryOrder(payload) {
    const {
        type,
        consignorName,
        consigneeName,
        pickupAddress,
        deliveryAddress,
        branchId,
        barcode,
        qrCode,
        packageCount,
        companyId,
        clientId,
    } = payload;

    if (!type || !['PICKUP', 'DELIVERY'].includes(type.toUpperCase())) {
        throw AppError.badRequest('type must be PICKUP or DELIVERY');
    }

    const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const prefix = type.toUpperCase() === 'PICKUP' ? `PU-${todayStr}-` : `DEL-${todayStr}-`;
    const count = await prisma.oPS_Pickup_Delivery_Order.count({
        where: { orderNumber: { startsWith: prefix } },
    });
    const orderNumber = `${prefix}${String(count + 1).padStart(4, '0')}`;
    const generatedCode = barcode || qrCode || orderNumber;

    return prisma.oPS_Pickup_Delivery_Order.create({
        data: {
            orderNumber,
            type: type.toUpperCase(),
            consignorName: consignorName || null,
            consigneeName: consigneeName || null,
            pickupAddress: pickupAddress || null,
            deliveryAddress: deliveryAddress || null,
            branchId: branchId || null,
            status: 'CREATED',
            barcode: generatedCode,
            qrCode: generatedCode,
            packageCount: packageCount ? parseInt(packageCount, 10) : 1,
            companyId: companyId || null,
            clientId: clientId ? parseInt(clientId, 10) : null,
        },
    });
}

async function createLocalChallan(payload) {
    const { vehicleNumber, driverId, branchId, pickupScanData, deliveryScanData, remarks, companyId, clientId } = payload;
    const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const prefix = `LC-${todayStr}-`;
    const count = await prisma.oPS_Local_Challan.count({
        where: { challanNumber: { startsWith: prefix } },
    });
    const challanNumber = `${prefix}${String(count + 1).padStart(4, '0')}`;

    return prisma.oPS_Local_Challan.create({
        data: {
            challanNumber,
            vehicleNumber: vehicleNumber || null,
            driverId: driverId || null,
            branchId: branchId || null,
            status: 'CREATED',
            pickupScanData: pickupScanData || null,
            deliveryScanData: deliveryScanData || null,
            remarks: remarks || null,
            companyId: companyId || null,
            clientId: clientId ? parseInt(clientId, 10) : null,
        },
    });
}

async function createLineChallan(payload) {
    const { fromBranchId, toBranchId, vehicleNumber, loadingScanData, remarks, companyId, clientId } = payload;
    const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const prefix = `LNC-${todayStr}-`;
    const count = await prisma.oPS_Line_Challan.count({
        where: { challanNumber: { startsWith: prefix } },
    });
    const challanNumber = `${prefix}${String(count + 1).padStart(4, '0')}`;

    return prisma.oPS_Line_Challan.create({
        data: {
            challanNumber,
            fromBranchId: fromBranchId || null,
            toBranchId: toBranchId || null,
            vehicleNumber: vehicleNumber || null,
            status: 'LOADING',
            loadingScanData: loadingScanData || null,
            remarks: remarks || null,
            companyId: companyId || null,
            clientId: clientId ? parseInt(clientId, 10) : null,
        },
    });
}

async function scanBarcodeOrQr(code) {
    if (!code) {
        throw AppError.badRequest('Barcode or QR code is required');
    }

    const order = await prisma.oPS_Pickup_Delivery_Order.findFirst({
        where: {
            OR: [
                { barcode: code },
                { qrCode: code },
                { orderNumber: code },
            ],
        },
        include: {
            branch: { select: { id: true, name: true } },
        },
    });

    if (!order) {
        throw AppError.notFound('Package or order details not found for scanned code');
    }

    return order;
}

async function uploadPOD(id, podUrl) {
    if (!id || !podUrl) {
        throw AppError.badRequest('Order ID and podUrl are required');
    }

    const order = await prisma.oPS_Pickup_Delivery_Order.findUnique({
        where: { id },
    });

    if (!order) {
        throw AppError.notFound('Pickup/Delivery order not found');
    }

    return prisma.oPS_Pickup_Delivery_Order.update({
        where: { id },
        data: {
            podUrl,
            status: 'DELIVERED',
            updatedAt: new Date(),
        },
    });
}

module.exports = {
    createPickupDeliveryOrder,
    createLocalChallan,
    createLineChallan,
    scanBarcodeOrQr,
    uploadPOD,
};
