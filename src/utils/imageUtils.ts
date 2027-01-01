/**
 * Compresses and resizes a user-uploaded photo client-side so invitations save fast and load smoothly.
 */
export async function compressImageFile(
  file: File,
  maxWidth = 1400,
  quality = 0.84
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Vui lòng chọn tệp hình ảnh (JPG, PNG, WebP).');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Không thể đọc tệp hình ảnh.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Tệp hình ảnh không hợp lệ.'));
    image.src = dataUrl;
  });

  const scale = img.width > maxWidth ? maxWidth / img.width : 1;
  const targetW = Math.round(img.width * scale);
  const targetH = Math.round(img.height * scale);

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return dataUrl;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, targetW, targetH);

  return canvas.toDataURL('image/jpeg', quality);
}

export function formatVietnameseDate(isoDate: string): {
  weekday: string;
  day: string;
  month: string;
  year: string;
  fullText: string;
} {
  if (!isoDate) {
    return {
      weekday: 'Chủ Nhật',
      day: '16',
      month: '05',
      year: '2027',
      fullText: 'Chủ Nhật, 16 tháng 05 năm 2027',
    };
  }

  const [yStr, mStr, dStr] = isoDate.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  const dateObj = new Date(y, (m || 1) - 1, d || 1);

  const weekdays = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  const weekday = weekdays[dateObj.getDay()] || 'Chủ Nhật';
  const day = String(d || 1).padStart(2, '0');
  const month = String(m || 1).padStart(2, '0');
  const year = String(y || 2027);

  return {
    weekday,
    day,
    month,
    year,
    fullText: `${weekday}, ngày ${day} tháng ${month} năm ${year}`,
  };
}
