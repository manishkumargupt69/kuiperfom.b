const { PrismaClient } = require('@prisma/client');

async function checkArea() {
    const sourcePrisma = new PrismaClient({ datasources: { db: { url: 'postgresql://logimind_dev:Ashish123!@34.100.253.156:5432/logimind_dev' } } });
    const targetPrisma = new PrismaClient({ datasources: { db: { url: 'postgresql://fom_user:FOM123@34.100.253.156:5432/fom_db' } } });

    try {
        const srcAreas = await sourcePrisma.mST_OPS_GEO_PostalCode_Area.count();
        const tgtAreas = await targetPrisma.mST_OPS_GEO_PostalCode_Area.count();
        console.log('Source PostalCodeArea count:', srcAreas);
        console.log('Target PostalCodeArea count:', tgtAreas);

        if (srcAreas > 0) {
            const sample = await sourcePrisma.mST_OPS_GEO_PostalCode_Area.findFirst();
            console.log('Sample Source Area:', sample);
        }
    } catch (err) {
        console.error('Error:', err);
    } finally {
        await sourcePrisma.$disconnect();
        await targetPrisma.$disconnect();
    }
}

checkArea();
