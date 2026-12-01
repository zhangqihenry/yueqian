import ExcelJS from 'exceljs';

const LIST_NAMES = { read: '确认阅读名单', study: '确认学习名单', sign: '确认签收名单' };

/** 版式参数：所有数据行使用同一行高，签名按比例缩放后在单元格内居中 */
const ROW_HEIGHT_PT = 45;
const COLUMNS = [
  { header: '序号', width: 7 },
  { header: '姓名', width: 14 },
  { header: '工号', width: 15 },
  { header: '部门', width: 22 },
  { header: '签名', width: 26 },
  { header: '确认时间', width: 19 },
];
const SIGNATURE_COL = 4;
const EMU_PER_PX = 9525;
const PX_PER_PT = 96 / 72;
const CELL_PADDING_PX = 6;
const FONT = '微软雅黑';

const pad = (n) => String(n).padStart(2, '0');
export function formatTime(ms) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function listTitle(batch) {
  const title = /^《.*》$/.test(batch.title) ? batch.title : `《${batch.title}》`;
  return `${title}${LIST_NAMES[batch.type]}`;
}

export function exportFilename(batch) {
  const safe = batch.title.replace(/[\\/:*?"<>|]/g, '_').slice(0, 80);
  return `${safe}-${LIST_NAMES[batch.type]}.xlsx`;
}

const collator = new Intl.Collator('zh-CN', { numeric: true });

/** 部门按后台部门名单的顺序排列，名单之外的部门排在后面，同部门内按工号排列 */
export async function buildWorkbook(batch, confirmations, departments = []) {
  const order = new Map(departments.map((name, index) => [name, index]));
  const rank = (name) => order.get(name) ?? departments.length;
  const rows = [...confirmations].sort(
    (a, b) =>
      rank(a.department) - rank(b.department) ||
      collator.compare(a.department, b.department) ||
      collator.compare(a.employee_no, b.employee_no),
  );

  const workbook = new ExcelJS.Workbook();
  workbook.creator = '阅签';
  workbook.created = new Date();
  const sheet = workbook.addWorksheet('确认名单', {
    views: [{ state: 'frozen', ySplit: 3 }],
    pageSetup: {
      paperSize: 9,
      orientation: 'portrait',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      horizontalCentered: true,
      printTitlesRow: '1:3',
      margins: { left: 0.5, right: 0.5, top: 0.6, bottom: 0.7, header: 0.3, footer: 0.3 },
    },
    headerFooter: { oddFooter: '&C第 &P 页 / 共 &N 页' },
  });
  sheet.columns = COLUMNS.map((column) => ({ width: column.width }));
  const lastCol = COLUMNS.length;

  sheet.mergeCells(1, 1, 1, lastCol);
  const titleCell = sheet.getCell(1, 1);
  titleCell.value = listTitle(batch);
  titleCell.font = { name: FONT, size: 16, bold: true };
  titleCell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  sheet.getRow(1).height = titleCell.value.length > 36 ? 62 : 42;

  sheet.mergeCells(2, 1, 2, lastCol);
  const metaCell = sheet.getCell(2, 1);
  metaCell.value = `共 ${rows.length} 人　　导出时间：${formatTime(Date.now())}`;
  metaCell.font = { name: FONT, size: 10, color: { argb: 'FF666666' } };
  metaCell.alignment = { horizontal: 'right', vertical: 'middle' };
  sheet.getRow(2).height = 22;

  const border = { style: 'thin', color: { argb: 'FF8C8C8C' } };
  const allBorders = { top: border, left: border, bottom: border, right: border };

  const headerRow = sheet.getRow(3);
  headerRow.height = 28;
  COLUMNS.forEach((column, index) => {
    const cell = headerRow.getCell(index + 1);
    cell.value = column.header;
    cell.font = { name: FONT, size: 11, bold: true };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF2F0EB' } };
    cell.border = allBorders;
  });

  // 一个字符宽度在 Excel 里约合 7 像素，在 WPS 里约合 8 像素。
  // 图片的最大宽度按较窄的算，保证两边都不越界；居中位置取中间值，两边的偏差都只有几个像素。
  const cellWidthPx = Math.round(COLUMNS[SIGNATURE_COL].width * 7.5);
  const cellHeightPx = ROW_HEIGHT_PT * PX_PER_PT;
  const maxW = Math.round(COLUMNS[SIGNATURE_COL].width * 7) - CELL_PADDING_PX * 2;
  const maxH = cellHeightPx - CELL_PADDING_PX * 2;

  rows.forEach((item, index) => {
    const rowNumber = index + 4;
    const row = sheet.getRow(rowNumber);
    row.height = ROW_HEIGHT_PT;
    const values = [index + 1, item.name, item.employee_no, item.department, '', formatTime(item.created_at)];
    values.forEach((value, col) => {
      const cell = row.getCell(col + 1);
      cell.value = value;
      cell.font = { name: FONT, size: 11 };
      cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      cell.border = allBorders;
    });
    row.getCell(3).numFmt = '@';

    const scale = Math.min(maxW / item.sig_w, maxH / item.sig_h);
    const width = Math.max(1, Math.round(item.sig_w * scale));
    const height = Math.max(1, Math.round(item.sig_h * scale));
    const imageId = workbook.addImage({ buffer: Buffer.from(item.signature), extension: 'png' });
    sheet.addImage(imageId, {
      tl: {
        nativeCol: SIGNATURE_COL,
        nativeColOff: Math.round(((cellWidthPx - width) / 2) * EMU_PER_PX),
        nativeRow: rowNumber - 1,
        nativeRowOff: Math.round(((cellHeightPx - height) / 2) * EMU_PER_PX),
      },
      ext: { width, height },
      editAs: 'oneCell',
    });
  });

  return Buffer.from(await workbook.xlsx.writeBuffer());
}
