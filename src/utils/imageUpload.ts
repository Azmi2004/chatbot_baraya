import type { UploadedImageAttachment } from '../types/chat';

const MAX_RAW_FILE_BYTES = 12 * 1024 * 1024; // 12 MB
const MAX_DIMENSION_PX = 1400;
const JPEG_QUALITY = 0.86;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Gagal maca file gambar.'));
      }
    };
    reader.onerror = () => reject(new Error('Gagal maca file gambar.'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Format gambar teu tiasa dibuka ku browser.'));
    img.src = src;
  });
}

export async function prepareImageAttachment(file: File): Promise<UploadedImageAttachment> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Mangga pilih file gambar (JPG, PNG, atawa WEBP).');
  }
  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new Error('Ukuran gambar ageung teuing (maksimal 12 MB).');
  }

  const rawDataUrl = await readFileAsDataUrl(file);

  try {
    const img = await loadImageElement(rawDataUrl);
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;

    if (!width || !height) {
      return {
        dataUrl: rawDataUrl,
        mimeType: file.type || 'image/jpeg',
        fileName: file.name,
      };
    }

    const largestSide = Math.max(width, height);
    const needsResize = largestSide > MAX_DIMENSION_PX || file.size > 650 * 1024;
    if (!needsResize && (file.type === 'image/jpeg' || file.type === 'image/png' || file.type === 'image/webp')) {
      return {
        dataUrl: rawDataUrl,
        mimeType: file.type,
        fileName: file.name,
      };
    }

    const scale = largestSide > MAX_DIMENSION_PX ? MAX_DIMENSION_PX / largestSide : 1;
    const targetWidth = Math.max(1, Math.round(width * scale));
    const targetHeight = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return {
        dataUrl: rawDataUrl,
        mimeType: file.type || 'image/jpeg',
        fileName: file.name,
      };
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const compressedUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
    return {
      dataUrl: compressedUrl,
      mimeType: 'image/jpeg',
      fileName: file.name,
    };
  } catch {
    return {
      dataUrl: rawDataUrl,
      mimeType: file.type || 'image/jpeg',
      fileName: file.name,
    };
  }
}

export function splitDataUrl(dataUrl: string): { mimeType: string; data: string } | null {
  const match = /^data:([^;]+);base64,(.+)$/.exec(dataUrl);
  if (!match) return null;
  return {
    mimeType: match[1],
    data: match[2],
  };
}
