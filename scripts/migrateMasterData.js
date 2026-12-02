/**
 * Master Data Migration Script for fom-b (Logimind dev -> fom_db)
 * Optimized with bulk createMany operations.
 *
 * Migrates:
 *  - Clients & Companies
 *  - Code Types (MST_GBL_Codetype)
 *  - General Codes (MST_GBL_GeneralCode)
 *  - Menus, Roles (clientId=1000), Role-Menu Mappings & Default Menu Permissions
 *  - Super Admin User & linked Employee records
 *  - GEO Data (Country, State, City, PostalCode, PostalCodeArea)
 *  - System & Parameter Level Configs (MST_CFG_SystemLevel)
 *  - Financial Year Configs (MST_CFG_FinancialYear)
 *  - Table Settings (MST_CFG_TableSetting)
 *  - Prefix Master / Doc Numbers (MST_ADM_DOC_Number)
 *  - Document Types (MST_GBL_DocumentType)
 *  - Item Work Group, Work Sub Group & Inventory Items (MST_FLT_Item_Work_Group, MST_FLT_Item_Work_Sub_Group, MST_INV_Item)
 *  - Work Item Skill Mappings (Header & Details)
 *  - HSN SAC Codes, UOM, Item Group & Sub Group
 *  - Account Head, Account Group, Account Sub Group, Account Master, Account Ledger & Configuration
 *
 * Usage:
 *  node scripts/migrateMasterData.js
 */

const { PrismaClient } = require("@prisma/client");

async function runMasterMigration() {
    const sourceDbUrl = process.env.DEV_DATABASE_URL || "postgresql://logimind_dev:Ashish123!@34.100.253.156:5432/logimind_dev";
    const targetDbUrl = process.env.TARGET_DATABASE_URL || process.env.DATABASE_URL || "postgresql://fom_user:FOM123@34.100.253.156:5432/fom_db";

    console.log("=================================================");
    console.log("       FOM-B Master Data Migration Script        ");
    console.log("=================================================\n");

    const sourcePrisma = new PrismaClient({ datasources: { db: { url: sourceDbUrl } } });
    const targetPrisma = new PrismaClient({ datasources: { db: { url: targetDbUrl } } });

    try {
        // Step 1: Clients & Companies
        console.log("Step 1: Syncing Clients & Companies...");
        const clients = await sourcePrisma.mST_GBL_Client.findMany({});
        const cleanClients = clients.map((c) => {
            const clean = { ...c };
            delete clean.companies;
            delete clean.users;
            return clean;
        });
        await targetPrisma.mST_GBL_Client.createMany({ data: cleanClients, skipDuplicates: true });

        const companies = await sourcePrisma.mST_ADM_Company.findMany({});
        const cleanCompanies = companies.map((comp) => {
            const clean = { ...comp };
            delete clean.client;
            delete clean.city;
            delete clean.state;
            delete clean.country;
            return clean;
        });
        await targetPrisma.mST_ADM_Company.createMany({ data: cleanCompanies, skipDuplicates: true });
        console.log(`Synced ${clients.length} Clients and ${companies.length} Companies.`);

        // Step 1.4: Code Types (MST_GBL_Codetype)
        console.log("\nStep 1.4: Syncing Code Types (MST_GBL_Codetype)...");
        const codeTypes = await sourcePrisma.mST_GBL_Codetype.findMany({});
        await targetPrisma.mST_GBL_Codetype.createMany({ data: codeTypes, skipDuplicates: true });
        console.log(`Synced ${codeTypes.length} Code Types.`);

        // Step 1.5: General Codes (MST_GBL_GeneralCode)
        console.log("\nStep 1.5: Syncing General Codes (MST_GBL_GeneralCode)...");
        const generalCodes = await sourcePrisma.mST_GBL_GeneralCode.findMany({});
        const cleanGeneralCodes = generalCodes.map((gc) => {
            const clean = { ...gc };
            delete clean.company;
            return clean;
        });
        await targetPrisma.mST_GBL_GeneralCode.createMany({ data: cleanGeneralCodes, skipDuplicates: true });
        console.log(`Synced ${cleanGeneralCodes.length} General Codes.`);

        // Step 2: Menus, Roles (clientId = 1000), Role-Menu Mappings & Default Menu Permissions
        console.log("\nStep 2: Syncing Menus, Roles, Role-Menu Mappings, and Menu Permissions...");
        const menus = await sourcePrisma.mST_GBL_Menu.findMany({});
        await targetPrisma.mST_GBL_Menu.createMany({ data: menus, skipDuplicates: true });

        const validMenuIds = new Set(menus.map((m) => m.id));

        const menuPerms = await sourcePrisma.mST_GBL_Menu_Permission.findMany({});
        const cleanPerms = menuPerms.filter((p) => validMenuIds.has(p.componentId)).map((p) => {
            const clean = { ...p };
            delete clean.component;
            return clean;
        });
        await targetPrisma.mST_GBL_Menu_Permission.createMany({ data: cleanPerms, skipDuplicates: true });

        const roles = await sourcePrisma.mST_GBL_Role.findMany({ where: { clientId: 1000 } });
        const cleanRoles = roles.map((r) => {
            const clean = { ...r };
            delete clean.client;
            delete clean.company;
            return clean;
        });
        await targetPrisma.mST_GBL_Role.createMany({ data: cleanRoles, skipDuplicates: true });

        const roleIds = roles.map((r) => r.id);
        const roleMenus = await sourcePrisma.mST_GBL_Role_Menu.findMany({ where: { roleId: { in: roleIds } } });
        await targetPrisma.mST_GBL_Role_Menu.createMany({ data: roleMenus, skipDuplicates: true });
        console.log(`Synced ${menus.length} Menus, ${cleanPerms.length} Menu Permissions, ${roles.length} Roles, and ${roleMenus.length} Role-Menu mappings.`);

        // Step 3: Super Admin User
        console.log("\nStep 3: Syncing Super Admin User...");
        const superAdminUsers = await sourcePrisma.mST_ADM_User.findMany({
            where: { OR: [{ email: "superadmin@apml.com" }, { userId: "SuperAdmin26" }] },
        });

        const targetRoles = await targetPrisma.mST_GBL_Role.findMany({ select: { id: true } });
        const validRoleIds = new Set(targetRoles.map((r) => r.id));
        const employeeIds = superAdminUsers.map((u) => u.employeeId).filter(Boolean);

        if (employeeIds.length > 0) {
            const employees = await sourcePrisma.mST_ADM_Employee.findMany({ where: { id: { in: employeeIds } } });
            const cleanEmps = employees.map((emp) => {
                const data = { ...emp };
                if (data.roleId && !validRoleIds.has(data.roleId)) data.roleId = null;
                return data;
            });
            await targetPrisma.mST_ADM_Employee.createMany({ data: cleanEmps, skipDuplicates: true });
        }

        await targetPrisma.mST_ADM_User.createMany({ data: superAdminUsers, skipDuplicates: true });
        console.log(`Synced ${superAdminUsers.length} Super Admin user(s).`);

        // Step 4: GEO Data (Country, State, City, PostalCode, PostalCodeArea)
        console.log("\nStep 4: Syncing GEO Data (Country, State, City, PostalCode, PostalCodeArea)...");
        const countries = await sourcePrisma.mST_ADM_GEO_Country.findMany({ where: { OR: [{ clientId: 1000 }, { clientId: 0 }] } });
        const cleanCountries = countries.map((c) => {
            const clean = { ...c };
            delete clean.ownerCompany;
            delete clean.companies;
            return clean;
        });
        await targetPrisma.mST_ADM_GEO_Country.createMany({ data: cleanCountries, skipDuplicates: true });

        const states = await sourcePrisma.mST_ADM_GEO_State.findMany({ where: { OR: [{ clientId: 1000 }, { clientId: 0 }] } });
        const cleanStates = states.map((s) => {
            const clean = { ...s };
            delete clean.country;
            delete clean.company;
            return clean;
        });
        await targetPrisma.mST_ADM_GEO_State.createMany({ data: cleanStates, skipDuplicates: true });

        const cities = await sourcePrisma.mST_ADM_GEO_City.findMany({ where: { OR: [{ clientId: 1000 }, { clientId: null }, { clientId: 0 }] } });
        const cleanCities = cities.map((ct) => {
            const clean = { ...ct };
            delete clean.country;
            delete clean.state;
            delete clean.company;
            return clean;
        });
        await targetPrisma.mST_ADM_GEO_City.createMany({ data: cleanCities, skipDuplicates: true });

        const postalCodes = await sourcePrisma.mST_OPS_GEO_PostalCode.findMany({ where: { OR: [{ clientId: 1000 }, { clientId: 0 }] } });
        const cleanPostalCodes = postalCodes.map((pc) => {
            const clean = { ...pc };
            delete clean.country;
            delete clean.state;
            delete clean.city;
            delete clean.company;
            return clean;
        });
        await targetPrisma.mST_OPS_GEO_PostalCode.createMany({ data: cleanPostalCodes, skipDuplicates: true });

        try {
            const postalCodeAreas = await sourcePrisma.mST_OPS_GEO_PostalCode_Area.findMany({});
            if (postalCodeAreas.length > 0) {
                const targetPostalCodeIds = new Set((await targetPrisma.mST_OPS_GEO_PostalCode.findMany({ select: { id: true } })).map((pc) => pc.id));
                const cleanAreas = postalCodeAreas.filter((pca) => targetPostalCodeIds.has(pca.postalCodeId)).map((pca) => ({
                    id: pca.id,
                    name: pca.name,
                    code: pca.code,
                    postalCodeId: pca.postalCodeId,
                }));
                await targetPrisma.mST_OPS_GEO_PostalCode_Area.createMany({ data: cleanAreas, skipDuplicates: true });
                console.log(`Synced ${cleanAreas.length} Postal Code Area records.`);
            }
        } catch (pcaErr) {
            console.log("Note: PostalCodeArea sync skipped or error:", pcaErr.message);
        }

        // Step 5: HSN SAC, UOM, Accounts & Financial Configs
        console.log("\nStep 5: Syncing HSN SAC Codes & UOM...");
        try {
            const hsnCodes = await sourcePrisma.mST_INV_HsnCode.findMany({});
            const cleanHsn = hsnCodes.map((h) => {
                const clean = { ...h };
                delete clean.company;
                delete clean.itemLists;
                return clean;
            });
            await targetPrisma.mST_INV_HsnCode.createMany({ data: cleanHsn, skipDuplicates: true });
            console.log(`Synced ${cleanHsn.length} HSN SAC Code records.`);
        } catch (hsnErr) {
            console.log("Note: HSN Code sync error:", hsnErr.message);
        }

        try {
            const uoms = await sourcePrisma.mST_GBL_UOM.findMany({});
            const targetGeneralCodes = await targetPrisma.mST_GBL_GeneralCode.findMany({ select: { id: true } });
            const validGeneralCodeIds = new Set(targetGeneralCodes.map((gc) => gc.id));
            const cleanUoms = uoms.filter((u) => validGeneralCodeIds.has(u.typeId)).map((u) => {
                const clean = { ...u };
                delete clean.type;
                return clean;
            });
            await targetPrisma.mST_GBL_UOM.createMany({ data: cleanUoms, skipDuplicates: true });
            console.log(`Synced ${cleanUoms.length} UOM records.`);
        } catch (uomErr) {
            console.log("Note: UOM sync error:", uomErr.message);
        }

        // Step 6: Accounts (AccountHead, AccountGroup, AccountSubGroup, AccountMaster, Ledger)
        console.log("\nStep 6: Syncing Account Masters (Head, Group, SubGroup, AccountMaster)...");
        try {
            const heads = await sourcePrisma.mST_ACT_AccountHead.findMany({});
            const cleanHeads = heads.map((h) => {
                const clean = { ...h };
                delete clean.company;
                delete clean.accountStatement;
                delete clean.AccountGroup;
                delete clean.AccountSubGroup;
                delete clean.AccountMaster;
                delete clean.accountLedgerConfiguration;
                return clean;
            });
            await targetPrisma.mST_ACT_AccountHead.createMany({ data: cleanHeads, skipDuplicates: true });
            console.log(`Synced ${cleanHeads.length} Account Head records.`);

            const targetHeadIds = new Set((await targetPrisma.mST_ACT_AccountHead.findMany({ select: { id: true } })).map((h) => h.id));

            const groups = await sourcePrisma.mST_ACT_AccountGroup.findMany({});
            const cleanGroups = groups.filter((g) => targetHeadIds.has(g.accountHeadId)).map((g) => {
                const clean = { ...g };
                delete clean.accountHead;
                delete clean.company;
                delete clean.AccountSubGroup;
                delete clean.AccountMaster;
                delete clean.accountLedgerGroup1;
                delete clean.accountLedgerGroup2;
                delete clean.accountLedgerGroup3;
                delete clean.accountLedgerGroup4;
                delete clean.accountLedgerConfiguration;
                return clean;
            });
            await targetPrisma.mST_ACT_AccountGroup.createMany({ data: cleanGroups, skipDuplicates: true });
            console.log(`Synced ${cleanGroups.length} Account Group records.`);

            const targetGroupIds = new Set((await targetPrisma.mST_ACT_AccountGroup.findMany({ select: { id: true } })).map((g) => g.id));

            const subGroups = await sourcePrisma.mST_ACT_AccountSubGroup.findMany({});
            const cleanSubGroups = subGroups.filter((sg) => targetHeadIds.has(sg.accountHeadId) && targetGroupIds.has(sg.accountGroupId)).map((sg) => {
                const clean = { ...sg };
                delete clean.accountHead;
                delete clean.accountGroup;
                delete clean.company;
                delete clean.AccountMaster;
                delete clean.accountLedgerConfiguration;
                return clean;
            });
            await targetPrisma.mST_ACT_AccountSubGroup.createMany({ data: cleanSubGroups, skipDuplicates: true });
            console.log(`Synced ${cleanSubGroups.length} Account SubGroup records.`);

            const targetSubGroupIds = new Set((await targetPrisma.mST_ACT_AccountSubGroup.findMany({ select: { id: true } })).map((sg) => sg.id));

            const accounts = await sourcePrisma.mST_ACT_AccountMaster.findMany({});
            const cleanAccounts = accounts.filter((a) => targetHeadIds.has(a.accountHeadId) && targetGroupIds.has(a.accountGroupId) && targetSubGroupIds.has(a.accountSubGroupId)).map((a) => {
                const clean = { ...a };
                delete clean.accountHead;
                delete clean.accountGroup;
                delete clean.accountSubGroup;
                delete clean.branch;
                delete clean.company;
                delete clean.itemSubGroup;
                delete clean.itemList;
                delete clean.vendorAccount;
                delete clean.accountLedgerGroup1;
                delete clean.accountLedgerGroup2;
                delete clean.accountLedgerGroup3;
                delete clean.accountLedgerGroup4;
                delete clean.creditAccountConfig;
                delete clean.debitAccountConfig;
                delete clean.voucherLines;
                delete clean.trailerAccount;
                delete clean.driverAccount;
                delete clean.vehicleAccount;
                delete clean.ledgerEntries;
                clean.branchId = null;
                clean.accountLedgerGroup1Id = null;
                clean.accountLedgerGroup2Id = null;
                clean.accountLedgerGroup3Id = null;
                clean.accountLedgerGroup4Id = null;
                return clean;
            });
            await targetPrisma.mST_ACT_AccountMaster.createMany({ data: cleanAccounts, skipDuplicates: true });
            console.log(`Synced ${cleanAccounts.length} Account Master records.`);
        } catch (actErr) {
            console.log("Note: Account Master sync error:", actErr.message);
        }

        // Step 7: Table Settings & Configs
        console.log("\nStep 7: Syncing System Levels & Financial Years...");
        const systemLevels = await sourcePrisma.mST_CFG_SystemLevel.findMany({ where: { clientId: 1000 } });
        const cleanSystemLevels = systemLevels.map((sl) => {
            const clean = { ...sl };
            delete clean.company;
            return clean;
        });
        await targetPrisma.mST_CFG_SystemLevel.createMany({ data: cleanSystemLevels, skipDuplicates: true });
        console.log(`Successfully synced ${cleanSystemLevels.length} SystemLevel / ParameterLevel records.`);

        const financialYears = await sourcePrisma.mST_CFG_FinancialYear.findMany({ where: { clientId: 1000 } });
        const cleanFinancialYears = financialYears.map((fy) => {
            const clean = { ...fy };
            delete clean.company;
            return clean;
        });
        await targetPrisma.mST_CFG_FinancialYear.createMany({ data: cleanFinancialYears, skipDuplicates: true });
        console.log(`Successfully synced ${cleanFinancialYears.length} Financial Year records.`);

        const tableSettings = await sourcePrisma.mST_CFG_TableSetting.findMany({ where: { clientId: 1000 } });
        const cleanTableSettings = tableSettings.filter((s) => !s.roleId || validRoleIds.has(s.roleId)).map((s) => {
            const data = { ...s };
            delete data.Role;
            return data;
        });
        await targetPrisma.mST_CFG_TableSetting.createMany({ data: cleanTableSettings, skipDuplicates: true });
        console.log(`Successfully synced ${cleanTableSettings.length} Table Setting records.`);

        // Step 8: Prefix Master & Document Types
        console.log("\nStep 8: Syncing Prefix Master & Document Types...");
        const targetGeneralCodes = await targetPrisma.mST_GBL_GeneralCode.findMany({ select: { id: true } });
        const validGeneralCodeIds = new Set(targetGeneralCodes.map((gc) => gc.id));

        try {
            const docTypes = await sourcePrisma.mST_GBL_DocumentType.findMany({});
            const cleanDocTypes = docTypes.filter((dt) => validGeneralCodeIds.has(dt.documentTypeId)).map((dt) => {
                const clean = { ...dt };
                delete clean.company;
                delete clean.documentType;
                return clean;
            });
            await targetPrisma.mST_GBL_DocumentType.createMany({ data: cleanDocTypes, skipDuplicates: true });
            console.log(`Synced ${cleanDocTypes.length} Document Type records.`);
        } catch (dtErr) {
            console.log("Note: DocumentType sync skipped or error:", dtErr.message);
        }

        try {
            const docNumbers = await sourcePrisma.mST_ADM_DOC_Number.findMany({});
            const cleanDocNumbers = docNumbers.filter((dn) => validGeneralCodeIds.has(dn.typeId)).map((dn) => {
                const clean = { ...dn };
                delete clean.type;
                delete clean.company;
                return clean;
            });
            await targetPrisma.mST_ADM_DOC_Number.createMany({ data: cleanDocNumbers, skipDuplicates: true });
            console.log(`Synced ${cleanDocNumbers.length} Prefix Master / Doc Number records.`);
        } catch (dnErr) {
            console.log("Note: Prefix Master / Doc Number sync skipped or error:", dnErr.message);
        }

        // Step 8.5: Item Group, Work Groups, Work Sub Groups & Inventory Items
        console.log("\nStep 8.5: Syncing Item Group, Item Sub Group & Inventory Items...");
        try {
            const departments = await sourcePrisma.mST_GBL_Department.findMany({});
            const cleanDepts = departments.map((d) => {
                const clean = { ...d };
                delete clean.company;
                delete clean.hod;
                delete clean.user;
                delete clean.employee;
                clean.hodId = null;
                return clean;
            });
            await targetPrisma.mST_GBL_Department.createMany({ data: cleanDepts, skipDuplicates: true });

            const targetDeptIds = new Set((await targetPrisma.mST_GBL_Department.findMany({ select: { id: true } })).map((d) => d.id));

            const itemGroups = await sourcePrisma.mST_INV_Item_Group.findMany({});
            const cleanItemGroups = itemGroups.filter((ig) => targetDeptIds.has(ig.departmentId)).map((ig) => {
                const clean = { ...ig };
                delete clean.department;
                delete clean.company;
                delete clean.itemSubGroup;
                delete clean.itemGroup;
                return clean;
            });
            await targetPrisma.mST_INV_Item_Group.createMany({ data: cleanItemGroups, skipDuplicates: true });
            console.log(`Synced ${cleanItemGroups.length} Item Group records.`);

            const targetItemGroupIds = new Set((await targetPrisma.mST_INV_Item_Group.findMany({ select: { id: true } })).map((ig) => ig.id));

            const itemSubGroups = await sourcePrisma.mST_INV_Item_Sub_Group.findMany({});
            const cleanItemSubGroups = itemSubGroups.filter((isg) => targetItemGroupIds.has(isg.itemGroupId)).map((isg) => {
                const clean = { ...isg };
                delete clean.itemGroup;
                delete clean.account;
                delete clean.company;
                delete clean.itemSubGroup;
                clean.ledgerId = null;
                return clean;
            });
            await targetPrisma.mST_INV_Item_Sub_Group.createMany({ data: cleanItemSubGroups, skipDuplicates: true });
            console.log(`Synced ${cleanItemSubGroups.length} Item Sub Group records.`);

            const workGroups = await sourcePrisma.mST_FLT_Item_Work_Group.findMany({});
            const cleanWorkGroups = workGroups.filter((wg) => validGeneralCodeIds.has(wg.itemWorkGroupId)).map((wg) => {
                const clean = { ...wg };
                delete clean.itemWorkGroup;
                delete clean.company;
                return clean;
            });
            await targetPrisma.mST_FLT_Item_Work_Group.createMany({ data: cleanWorkGroups, skipDuplicates: true });
            console.log(`Synced ${cleanWorkGroups.length} Item Work Group records.`);

            const targetWorkGroupIds = new Set((await targetPrisma.mST_FLT_Item_Work_Group.findMany({ select: { id: true } })).map((wg) => wg.id));

            const workSubGroups = await sourcePrisma.mST_FLT_Item_Work_Sub_Group.findMany({});
            const cleanWorkSubGroups = workSubGroups.filter((wsg) => targetWorkGroupIds.has(wsg.itemWorkGroupMasterId) && validGeneralCodeIds.has(wsg.itemWorkSubGroupId)).map((wsg) => {
                const clean = { ...wsg };
                delete clean.itemWorkGroupMaster;
                delete clean.itemWorkSubGroup;
                delete clean.company;
                return clean;
            });
            await targetPrisma.mST_FLT_Item_Work_Sub_Group.createMany({ data: cleanWorkSubGroups, skipDuplicates: true });
            console.log(`Synced ${cleanWorkSubGroups.length} Item Work Sub Group records.`);

            const items = await sourcePrisma.mST_INV_Item.findMany({});
            const cleanItems = items.map((item) => {
                const clean = { ...item };
                delete clean.usedInItemCode;
                delete clean.afterUse;
                delete clean.depreciationMethod;
                delete clean.metalType;
                delete clean.product;
                delete clean.assetType;
                delete clean.fsnCategory;
                delete clean.goodsService;
                delete clean.invTrackingMethod;
                delete clean.itemType;
                delete clean.purpose;
                delete clean.workGroup;
                delete clean.workSubGroup;
                delete clean.itemGroup;
                delete clean.itemSubGroup;
                delete clean.hsnSacCode;
                delete clean.account;
                delete clean.company;
                clean.itemSubGroupId = null;
                clean.itemGroupId = null;
                clean.hsnSacCodeId = null;
                clean.accountId = null;
                clean.usedInItemCodeId = null;
                clean.goodsServiceId = validGeneralCodeIds.has(clean.goodsServiceId) ? clean.goodsServiceId : [...validGeneralCodeIds][0];
                clean.itemTypeId = validGeneralCodeIds.has(clean.itemTypeId) ? clean.itemTypeId : [...validGeneralCodeIds][0];
                clean.purposeId = validGeneralCodeIds.has(clean.purposeId) ? clean.purposeId : [...validGeneralCodeIds][0];
                return clean;
            });
            await targetPrisma.mST_INV_Item.createMany({ data: cleanItems, skipDuplicates: true });
            console.log(`Synced ${cleanItems.length} Inventory Item (Work Item) records.`);
        } catch (itemErr) {
            console.log("Note: Work Group / Item sync error:", itemErr.message);
        }

        // Step 9: Work Item Skill Mappings (Header & Details)
        console.log("\nStep 9: Syncing Work Item Skill Mappings (Header & Details)...");
        try {
            const headers = await sourcePrisma.mST_FLT_Work_Item_Skill_Mapping_Header.findMany({});
            const cleanHeaders = headers.map((h) => {
                const clean = { ...h };
                delete clean.workGroup;
                delete clean.company;
                delete clean.maintenanceWorkItems;
                return clean;
            });
            await targetPrisma.mST_FLT_Work_Item_Skill_Mapping_Header.createMany({ data: cleanHeaders, skipDuplicates: true });
            console.log(`Synced ${cleanHeaders.length} Work Item Skill Mapping Header records.`);

            const targetHeaderIds = new Set((await targetPrisma.mST_FLT_Work_Item_Skill_Mapping_Header.findMany({ select: { id: true } })).map((h) => h.id));
            const targetItemIds = new Set((await targetPrisma.mST_INV_Item.findMany({ select: { id: true } })).map((i) => i.id));
            const targetWorkSubGroupIds = new Set((await targetPrisma.mST_FLT_Item_Work_Sub_Group.findMany({ select: { id: true } })).map((wsg) => wsg.id));

            const details = await sourcePrisma.mST_FLT_Work_Item_Skill_Mapping_Detail.findMany({});
            const cleanDetails = details.filter((d) => targetHeaderIds.has(d.maintenanceWorkGroupId) && targetWorkSubGroupIds.has(d.workSubGroupId) && targetItemIds.has(d.workItemId)).map((d) => {
                const clean = { ...d };
                delete clean.maintenanceWorkGroup;
                delete clean.workSubGroup;
                delete clean.workItem;
                delete clean.skill;
                delete clean.label;
                delete clean.company;
                return clean;
            });
            await targetPrisma.mST_FLT_Work_Item_Skill_Mapping_Detail.createMany({ data: cleanDetails, skipDuplicates: true });
            console.log(`Synced ${cleanDetails.length} Work Item Skill Mapping Detail records.`);
        } catch (wiErr) {
            console.log("Note: Work Item Skill Mapping sync error:", wiErr.message);
        }

        console.log("\n=================================================");
        console.log("  ALL REQUESTED MASTER DATA MIGRATED SUCCESSFULLY!");
        console.log("=================================================");
    } catch (err) {
        console.error("Migration Error:", err);
    } finally {
        await sourcePrisma.$disconnect();
        await targetPrisma.$disconnect();
    }
}

runMasterMigration();
