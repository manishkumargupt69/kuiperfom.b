const { PrismaClient } = require("@prisma/client");

async function syncPermissions() {
    const sourcePrisma = new PrismaClient({
        datasources: { db: { url: "postgresql://logimind_dev:Ashish123!@34.100.253.156:5432/logimind_dev" } },
    });
    const targetPrisma = new PrismaClient({
        datasources: { db: { url: "postgresql://fom_user:FOM123@34.100.253.156:5432/fom_db" } },
    });

    try {
        console.log("Syncing MST_GBL_Menu_Permission...");
        const menuPerms = await sourcePrisma.mST_GBL_Menu_Permission.findMany({});
        console.log(`Found ${menuPerms.length} menu permissions in logimind_dev.`);

        const targetMenus = await targetPrisma.mST_GBL_Menu.findMany({ select: { id: true } });
        const validMenuIds = new Set(targetMenus.map((m) => m.id));

        const cleanPerms = menuPerms.filter((p) => validMenuIds.has(p.componentId)).map((p) => {
            const clean = { ...p };
            delete clean.component;
            return clean;
        });

        await targetPrisma.mST_GBL_Menu_Permission.createMany({ data: cleanPerms, skipDuplicates: true });
        console.log(`Synced ${cleanPerms.length} MST_GBL_Menu_Permission records to fom_db!`);

        console.log("\nSyncing all MST_GBL_Role_Menu...");
        const roleMenus = await sourcePrisma.mST_GBL_Role_Menu.findMany({});
        const targetRoles = await targetPrisma.mST_GBL_Role.findMany({ select: { id: true } });
        const validRoleIds = new Set(targetRoles.map((r) => r.id));

        const cleanRoleMenus = roleMenus.filter((rm) => validRoleIds.has(rm.roleId) && validMenuIds.has(rm.componentId)).map((rm) => {
            const clean = { ...rm };
            delete clean.role;
            delete clean.component;
            return clean;
        });

        await targetPrisma.mST_GBL_Role_Menu.createMany({ data: cleanRoleMenus, skipDuplicates: true });
        console.log(`Synced ${cleanRoleMenus.length} MST_GBL_Role_Menu records to fom_db!`);
    } catch (err) {
        console.error("Error syncing permissions:", err);
    } finally {
        await sourcePrisma.$disconnect();
        await targetPrisma.$disconnect();
    }
}

syncPermissions();
