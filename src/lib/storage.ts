import { ref, uploadBytes, getDownloadURL } from 'firebase/storage'
import { storage, isStorageEnabled } from './firebase'
import { isValidHttpsUrl } from './utils'

export interface UploadResult {
  url: string
  provider: 'firebase-storage' | 'external-url' | 'inline-compressed'
}

/**
 * Resize an image client-side into a compact WebP/JPEG data URL only when Storage
 * is not enabled and the caller explicitly opts in for small previews/floor plans.
 */
async function compressImageToDataUrl(file: File, maxDim = 1280, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Could not read selected file.'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('Invalid image file.'))
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height))
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(img.width * scale))
        canvas.height = Math.max(1, Math.round(img.height * scale))
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'))
          return
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        const dataUrl = canvas.toDataURL('image/jpeg', quality)
        if (dataUrl.length > 350_000) {
          reject(
            new Error(
              'Image exceeds safe inline size (350 KB). Please provide an HTTPS image URL instead.',
            ),
          )
          return
        }
        resolve(dataUrl)
      }
      img.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  })
}

export async function uploadEventAsset(
  file: File,
  path: string,
  allowInlineFallback = true,
): Promise<UploadResult> {
  const image = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)
  if (!image && !(path.includes('/uploads/') && file.type === 'application/pdf')) {
    throw new Error('Choose a PNG, JPEG, GIF or WebP image. Registration uploads also accept PDF.')
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('File must be under 5 MB.')
  }

  if (isStorageEnabled && storage) {
    const storageRef = ref(storage, path)
    await uploadBytes(storageRef, file, { contentType: file.type })
    // Registration answers must not carry a reusable bearer download link.
    const url = path.includes('/uploads/') ? storageRef.toString() : await getDownloadURL(storageRef)
    return { url, provider: 'firebase-storage' }
  }

  if (allowInlineFallback && file.type.startsWith('image/')) {
    const url = await compressImageToDataUrl(file)
    return { url, provider: 'inline-compressed' }
  }

  throw new Error(
    'Direct file upload is unavailable right now. Please paste an externally hosted HTTPS image URL instead.',
  )
}

export function validateExternalImageUrl(url: string): string {
  const trimmed = url.trim()
  if (!isValidHttpsUrl(trimmed)) {
    throw new Error('Please enter a valid HTTPS image URL.')
  }
  return trimmed
}
