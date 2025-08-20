import { createRouteHandlerSupabaseClient } from '@/lib/supabase/server'
import { join } from 'path'

// Get the MediaVault base path (configurable)
export function getMediaVaultPath(): string {
  // In production, this could come from environment variable or settings
  return process.env.MEDIA_VAULT_PATH || `${process.env.HOME}/MediaVault`
}

// Generate signed URLs for raw/proxy files (team mode)
export async function generateSignedUrls(
  bucketName: string,
  filePaths: string[]
): Promise<Record<string, string>> {
  try {
    const supabase = createRouteHandlerSupabaseClient()
    const urls: Record<string, string> = {}
    
    for (const filePath of filePaths) {
      const { data, error } = await supabase.storage
        .from(bucketName)
        .createSignedUrl(filePath, 60 * 60 * 24 * 7) // 7 days
      
      if (error) {
        console.error(`Error creating signed URL for ${filePath}:`, error)
        urls[filePath] = ''
      } else {
        urls[filePath] = data.signedUrl
      }
    }
    
    return urls
  } catch (error) {
    console.error('Error generating signed URLs:', error)
    return {}
  }
}

// Generate public URLs for thumbnails (team mode)
export async function generatePublicUrls(
  bucketName: string,
  filePaths: string[]
): Promise<Record<string, string>> {
  try {
    const supabase = createRouteHandlerSupabaseClient()
    const urls: Record<string, string> = {}
    
    for (const filePath of filePaths) {
      const { data } = supabase.storage
        .from(bucketName)
        .getPublicUrl(filePath)
      
      urls[filePath] = data.publicUrl
    }
    
    return urls
  } catch (error) {
    console.error('Error generating public URLs:', error)
    return {}
  }
}

// Format a CSV row with proper escaping
export function formatCSVRow(values: (string | number | boolean | null | undefined)[]): string {
  return values.map(value => {
    if (value === null || value === undefined) {
      return ''
    }
    
    const str = String(value)
    
    // If the value contains comma, newline, or quotes, wrap in quotes and escape quotes
    if (str.includes(',') || str.includes('\n') || str.includes('\r') || str.includes('"')) {
      return `"${str.replace(/"/g, '""')}"`
    }
    
    return str
  }).join(',')
}

// Generate thumbnail filename from original filename
export function getThumbnailFilename(originalFilename: string): string {
  const nameWithoutExt = originalFilename.replace(/\.[^.]+$/, '')
  return `${nameWithoutExt}_thumb.jpg`
}

// Generate proxy filename from original filename
export function getProxyFilename(originalFilename: string): string {
  const nameWithoutExt = originalFilename.replace(/\.[^.]+$/, '')
  return `${nameWithoutExt}_proxy.mp4`
}

// Check if we're in team mode (Supabase) or local mode
export function isTeamMode(): boolean {
  return !!(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
}

// Generate the appropriate URL based on mode (local vs team)
export function generateAssetUrl(
  project: string,
  filename: string,
  type: 'raw' | 'proxy' | 'thumbnail'
): string {
  if (isTeamMode()) {
    // In team mode, return placeholder - these would be replaced with actual signed/public URLs
    const folder = type === 'raw' ? 'raw' : type === 'proxy' ? 'proxies' : 'thumbnails'
    let actualFilename = filename
    
    if (type === 'proxy') {
      actualFilename = getProxyFilename(filename)
    } else if (type === 'thumbnail') {
      actualFilename = getThumbnailFilename(filename)
    }
    
    return `supabase://storage/${project}/${folder}/${actualFilename}`
  } else {
    // Local mode - file:// URLs
    const mediaVaultPath = getMediaVaultPath()
    const folder = type === 'raw' ? 'raw' : type === 'proxy' ? 'proxies' : 'thumbnails'
    let actualFilename = filename
    
    if (type === 'proxy') {
      actualFilename = getProxyFilename(filename)
    } else if (type === 'thumbnail') {
      actualFilename = getThumbnailFilename(filename)
    }
    
    return `file://${join(mediaVaultPath, project, folder, actualFilename)}`
  }
}

// Sanitize filename for export (remove special chars that might cause issues)
export function sanitizeFilename(filename: string): string {
  return filename.replace(/[<>:"/\\|?*]/g, '_')
}

// Get file extension without dot
export function getFileExtension(filename: string): string {
  const lastDot = filename.lastIndexOf('.')
  return lastDot > 0 ? filename.substring(lastDot + 1).toLowerCase() : ''
}

// Format bytes to human readable string
export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B'
  
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

// Format duration from seconds to HH:MM:SS
export function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const secs = Math.floor(seconds % 60)
  
  if (hours > 0) {
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  } else {
    return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }
}