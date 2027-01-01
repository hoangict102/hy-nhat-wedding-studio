import type { GuestWish, RsvpEntry } from '../types/invitation';

export const GOOGLE_APPS_SCRIPT_TEMPLATE = `// Thiệp Cưới Dophin — Tự động lưu Xác Nhận Tham Dự (RSVP) & Lời Chúc vào Google Sheet
// Bước 1: Mở Google Sheet mới -> Tiện ích mở rộng -> Apps Script
// Bước 2: Xóa mã cũ, dán đoạn mã này vào và bấm Lưu
// Bước 3: Bấm Triển khai (Deploy) -> Tùy chọn triển khai mới -> Ứng dụng web (Web app)
//         - Thực thi với tư cách: Tôi (Me)
//         - Ai có quyền truy cập: Bất kỳ ai (Anyone)
// Bước 4: Sao chép URL Web App (/exec) và dán vào mục "Lưu Đám Mây" trong Thiệp Cưới Dophin!

function ensureSheets() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var rsvpSheet = ss.getSheetByName('RSVP') || ss.insertSheet('RSVP');
  if (rsvpSheet.getLastRow() === 0) {
    rsvpSheet.appendRow(['ID', 'ThoiGian', 'Slug', 'HoTen', 'SoDienThoai', 'TrangThai', 'PhiaKhach', 'SoNguoi', 'GhiChu']);
  }
  var wishSheet = ss.getSheetByName('LoiChuc') || ss.insertSheet('LoiChuc');
  if (wishSheet.getLastRow() === 0) {
    wishSheet.appendRow(['ID', 'ThoiGian', 'Slug', 'NguoiGui', 'QuanHe', 'LoiChuc']);
  }
  return { rsvpSheet: rsvpSheet, wishSheet: wishSheet };
}

function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents || '{}');
    var sheets = ensureSheets();
    var now = new Date().toISOString();
    var id = data.id || ('cloud-' + Date.now());
    if (data.type === 'rsvp') {
      sheets.rsvpSheet.appendRow([
        id, now, data.slug || '', data.guestName || '', data.phone || '',
        data.status || 'attending', data.side || 'both', Number(data.guestCount || 1), data.note || ''
      ]);
    } else if (data.type === 'wish') {
      sheets.wishSheet.appendRow([
        id, now, data.slug || '', data.author || '', data.relation || 'Khách mời', data.message || ''
      ]);
    }
    return ContentService.createTextOutput(JSON.stringify({ ok: true, id: id }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function doGet(e) {
  try {
    var slugFilter = (e && e.parameter && e.parameter.slug) || '';
    var sheets = ensureSheets();
    var rsvpRows = sheets.rsvpSheet.getDataRange().getValues().slice(1);
    var wishRows = sheets.wishSheet.getDataRange().getValues().slice(1);

    var rsvps = rsvpRows
      .filter(function(r) { return r[3] && (!slugFilter || !r[2] || r[2] === slugFilter); })
      .map(function(r) {
        return {
          id: String(r[0]), createdAt: String(r[1]), guestName: String(r[3]),
          phone: String(r[4] || ''), status: String(r[5] || 'attending'),
          side: String(r[6] || 'both'), guestCount: Number(r[7] || 1), note: String(r[8] || '')
        };
      }).reverse();

    var wishes = wishRows
      .filter(function(r) { return r[3] && r[5] && (!slugFilter || !r[2] || r[2] === slugFilter); })
      .map(function(r) {
        return {
          id: String(r[0]), createdAt: String(r[1]), author: String(r[3]),
          relation: String(r[4] || 'Khách mời'), message: String(r[5])
        };
      }).reverse();

    return ContentService.createTextOutput(JSON.stringify({ ok: true, rsvps: rsvps, wishes: wishes }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}`;

export async function postToCloudSync(
  cloudSyncUrl: string,
  payload: Record<string, unknown>
): Promise<boolean> {
  const url = (cloudSyncUrl || '').trim();
  if (!url.startsWith('http')) return false;
  try {
    // Use text/plain to avoid CORS preflight failures on Google Apps Script Web Apps
    await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
    });
    return true;
  } catch {
    return false;
  }
}

export async function fetchFromCloudSync(
  cloudSyncUrl: string,
  slug?: string
): Promise<{ rsvps: RsvpEntry[]; wishes: GuestWish[] } | null> {
  const url = (cloudSyncUrl || '').trim();
  if (!url.startsWith('http')) return null;
  try {
    const sep = url.includes('?') ? '&' : '?';
    const target = slug ? `${url}${sep}slug=${encodeURIComponent(slug)}` : url;
    const res = await fetch(target);
    if (!res.ok) return null;
    const data = (await res.json()) as {
      ok?: boolean;
      rsvps?: RsvpEntry[];
      wishes?: GuestWish[];
    };
    if (!data || data.ok === false) return null;
    return {
      rsvps: Array.isArray(data.rsvps) ? data.rsvps : [],
      wishes: Array.isArray(data.wishes) ? data.wishes : [],
    };
  } catch {
    return null;
  }
}

export function exportRsvpsToCsv(rsvps: RsvpEntry[], coupleLabel: string): void {
  const statusMap: Record<RsvpEntry['status'], string> = {
    attending: 'Chắc chắn tham dự',
    maybe: 'Sẽ cố gắng sắp xếp',
    declined: 'Tiếc quá, bận',
  };
  const sideMap: Record<RsvpEntry['side'], string> = {
    groom: 'Nhà Trai',
    bride: 'Nhà Gái',
    both: 'Cả hai bên',
  };

  const escapeCsv = (val: string | number) => `"${String(val ?? '').replace(/"/g, '""')}"`;

  const header = ['STT', 'Họ tên khách', 'Số điện thoại', 'Trạng thái', 'Phía khách', 'Số người', 'Ghi chú', 'Thời gian gửi'];
  const rows = rsvps.map((r, idx) => [
    idx + 1,
    r.guestName,
    r.phone || '',
    statusMap[r.status] || r.status,
    sideMap[r.side] || r.side,
    r.guestCount || 1,
    r.note || '',
    r.createdAt ? new Date(r.createdAt).toLocaleString('vi-VN') : '',
  ]);

  const csvBody = [header, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\n');
  const blob = new Blob(['\uFEFF' + csvBody], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safe = coupleLabel
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .toLowerCase();
  a.href = url;
  a.download = `thiep-cuoi-dophin-rsvp-${safe || 'dophin'}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
