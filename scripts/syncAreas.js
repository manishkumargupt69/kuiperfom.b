const { PrismaClient } = require('@prisma/client');

async function syncPostalCodeAreas() {
    const sourcePrisma = new PrismaClient({ datasources: { db: { url: 'postgresql://logimind_dev:Ashish123!@34.100.253.156:5432/logimind_dev' } } });
    const targetPrisma = new PrismaClient({ datasources: { db: { url: 'postgresql://fom_user:FOM123@34.100.253.156:5432/fom_db' } } });

    try {
        console.log('Fetching PostalCodeAreas from logimind_dev...');
        const sourceAreas = await sourcePrisma.mST_OPS_GEO_PostalCode_Area.findMany({});
        console.log(`Found ${sourceAreas.length} source areas.`);

        const targetPostalCodes = await targetPrisma.mST_OPS_GEO_PostalCode.findMany({ select: { id: true } });
        const validPostalCodeIds = new Set(targetPostalCodes.map((pc) => pc.id));

        const cleanAreas = sourceAreas.filter((pca) => validPostalCodeIds.has(pca.postalCodeId)).map((pca) => ({
            id: pca.id,
            name: pca.name,
            code: pca.code,
            postalCodeId: pca.postalCodeId,
        }));

        console.log(`Inserting ${cleanAreas.length} valid PostalCodeAreas into fom_db...`);
        const result = await targetPrisma.mST_OPS_GEO_PostalCode_Area.createMany({
            data: cleanAreas,
            skipDuplicates: true,
        });

        console.log('Successfully synced PostalCodeAreas!', result);
    } catch (err) {
        console.error('Error syncing PostalCodeAreas:', err);
    } finally {
        await sourcePrisma.$disconnect();
        await targetPrisma.$disconnect();
    }
}

syncPostalCodeAreas();
