const ExcelJS = require('exceljs');
const path = require('path');
const fs = require('fs');

function ensureDir(dirPath) {
    if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath, { recursive: true });
    }
}

function prepareExcelColumns(columns) {
    return columns.map((col) => {
        const headerText = String(col.header || col.key).trim();
        const displayHeader = col.required && !/\*\s*$/.test(headerText)
            ? `${headerText} *`
            : headerText;
        return {
            ...col,
            header: displayHeader,
            width: Math.max(col.width || 0, displayHeader.length + 5, 20)
        };
    });
}

function buildSampleValue(column, rowIndex = 1) {
    if (column.sampleValue !== undefined) {
        return column.sampleValue;
    }

    if (column.defaultValue !== undefined) {
        return column.defaultValue;
    }

    switch (column.type) {
    case 'string':
        return `${column.key}_sample_${rowIndex}`;
    case 'float':
    case 'number':
        return 100.5 + rowIndex;
    case 'int':
        return rowIndex;
    case 'boolean':
        return true;
    case 'date':
        return '2026-01-01';
    case 'json':
        return JSON.stringify({ sample: column.key });
    default:
        return `${column.key}_sample_${rowIndex}`;
    }
}

function buildSampleRow(columns) {
    return columns.reduce((acc, column) => {
        acc[column.key] = buildSampleValue(column);
        return acc;
    }, {});
}

function sanitizeFileNamePart(value) {
    return String(value || 'sample')
        .trim()
        .replace(/[<>:"/\\|?*\x00-\x1F]/g, '_')
        .replace(/\s+/g, '_');
}

function getDateToken(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

async function createSampleExcelFile({ sheetName, columns, fileBaseName, outputDir, sampleRow, lovData = {} }) {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet(sheetName);
    const preparedColumns = prepareExcelColumns(columns);
    worksheet.columns = preparedColumns;

    // ── 1. Header row styling 
    worksheet.getRow(1).eachCell((cell, colNumber) => {
        const col = preparedColumns[colNumber - 1];
        cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: col?.required ? 'FFFF0000' : 'FFB7DEE8' }
        };
        cell.font = { bold: true };
    });

    // ── 2. Sample row 
    const rowData = sampleRow || buildSampleRow(columns);
    const orderedRow = preparedColumns.map((col) => rowData[col.key] ?? '');
    worksheet.addRow(orderedRow);

    // ── 3. LOV sheet 
    if (Object.keys(lovData).length > 0) {
        const lovSheet = workbook.addWorksheet('LOV');
        const lovHeaders = Object.keys(lovData);
        const columnHeaderByKey = new Map(
            columns.map((column) => [column.key, String(column.header || column.key).trim()])
        );
    
        const lovDisplayHeaders = lovHeaders.map((key) => columnHeaderByKey.get(key) || key);
    
        // Header row with styling
        const headerRow = lovSheet.addRow(lovDisplayHeaders); 
        headerRow.eachCell((cell) => {
            cell.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: 'FFB7DEE8' }
            };
            cell.font = { bold: true };
        });
    
        // Data rows
        const maxRows = Math.max(...lovHeaders.map((h) => lovData[h].length));
        for (let i = 0; i < maxRows; i++) {
            const row = lovHeaders.map((h) => lovData[h][i] || '');
            lovSheet.addRow(row);
        }
    
        lovDisplayHeaders.forEach((displayHeader, idx) => {
            const key = lovHeaders[idx];
            const maxLen = Math.max(
                displayHeader.length,
                ...lovData[key].map((v) => String(v || '').length)
            );
            lovSheet.getColumn(idx + 1).width = Math.min(maxLen + 4, 40);
        });
    }

    // ── 4. File generation
    ensureDir(outputDir);

    const safeBaseName = sanitizeFileNamePart(fileBaseName);
    const fileName = `${safeBaseName}_${getDateToken()}.xlsx`;
    const filePath = path.join(outputDir, fileName);

    await workbook.xlsx.writeFile(filePath);

    return { fileName, filePath };
}

module.exports = {
    createSampleExcelFile,
};
