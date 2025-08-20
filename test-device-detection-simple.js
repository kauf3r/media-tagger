#!/usr/bin/env node
/**
 * Simple device detection test (no build required)
 * Usage: node test-device-detection-simple.js
 */

// Simple version of detectDevice function for testing
function detectDevice(exif, filename) {
  const make = exif.make?.toLowerCase() || '';
  const model = exif.model?.toLowerCase() || '';
  const file = filename.toLowerCase();
  
  // DJI devices
  if (make.includes('dji') || file.startsWith('dji_')) {
    if (model.includes('mavic') || file.includes('mavic')) {
      return { family: 'mavic', model: exif.model, confidence: 0.95 };
    }
    if (model.includes('mini') || file.includes('mini')) {
      return { family: 'mini3', model: exif.model, confidence: 0.95 };
    }
    return { family: 'mavic', model: exif.model, confidence: 0.8 };
  }
  
  // GoPro devices
  if (make.includes('gopro') || file.startsWith('gx') || file.startsWith('gh') || file.startsWith('gp')) {
    return { family: 'gopro', model: exif.model, confidence: 0.95 };
  }
  
  // iPhone devices
  if (make.includes('apple') || model.includes('iphone') || file.startsWith('img_') || file.startsWith('vid_')) {
    return { family: 'iphone', model: exif.model, confidence: 0.9 };
  }
  
  // DSLR cameras
  const dslrMakes = ['canon', 'nikon', 'sony', 'fujifilm', 'olympus', 'panasonic', 'pentax'];
  if (dslrMakes.some(brand => make.includes(brand))) {
    return { family: 'dslr', model: exif.model, confidence: 0.9 };
  }
  
  return { family: 'unknown', model: exif.model, confidence: 0.1 };
}

// Test cases - ADD YOUR REAL FILENAMES HERE
const testCases = [
// DJI Mavic 4 Pro examples (replace with your real filenames)
{ filename: 'DJI_20250806141220_0306_D.MP4', expectedFamily: 'mavic', exif: { make: 'DJI', model: 'Mavic 4 Pro' }, notes: 'Mavic 4 Pro video' },
 
  
// DJI Mini 3 Pro examples (replace with your real filenames)
{ filename: 'DJI_0072.MP4', expectedFamily: 'mini3', exif: { make: 'DJI', model: 'Mini 3 Pro' }, notes: 'Mini 3 Pro video' },

// iPhone examples (replace with your real filenames)
{ filename: 'IMG_2020.heic', expectedFamily: 'iphone', exif: { make: 'Apple', model: 'iPhone 12 Pro' }, notes: 'iPhone photo' },
{ filename: 'VID_0001.MOV', expectedFamily: 'iphone', exif: { make: 'Apple', model: 'iPhone 12 Pro' }, notes: 'iPhone video' },

// GoPro examples (replace with your real filenames)
{ filename: 'GH011029.MP4', expectedFamily: 'gopro', exif: { make: 'GoPro', model: 'HERO10 Black' }, notes: 'GoPro video' },
{ filename: 'GH010001.JPG', expectedFamily: 'gopro', exif: { make: 'GoPro', model: 'HERO10 Black' }, notes: 'GoPro photo' },  
  // Photogrammetry examples (replace with your real filenames)
  { filename: 'orthomosaic.tif', expectedFamily: 'unknown', exif: {}, notes: 'Processed orthomosaic - needs new category' },
  { filename: 'point_cloud.las', expectedFamily: 'unknown', exif: {}, notes: 'Point cloud export - needs new category' }
];

console.log('🔍 Device Detection Test Results');
console.log('================================\n');

testCases.forEach(({ filename, expectedFamily, exif, notes }) => {
  const result = detectDevice(exif || {}, filename);
  const status = result.family === expectedFamily ? '✅' : '❌';
  
  console.log(`${status} ${filename}`);
  console.log(`   Expected: ${expectedFamily}`);
  console.log(`   Detected: ${result.family} (confidence: ${result.confidence})`);
  console.log(`   EXIF: ${exif.make || 'none'} ${exif.model || ''}`);
  console.log(`   Notes: ${notes}`);
  
  if (result.family !== expectedFamily) {
    console.log(`   ⚠️  MISMATCH - Needs improvement`);
  }
  
  console.log();
});

console.log('\n📝 Next Steps:');
console.log('1. Replace the example filenames above with your REAL filenames');
console.log('2. Run: node test-device-detection-simple.js');
console.log('3. Look for ❌ mismatches');
console.log('4. Share results to improve detection logic');
console.log('\n💡 Add your actual filenames from:');
console.log('   - Mavic 4 Pro');
console.log('   - Mini 3 Pro'); 
console.log('   - iPhone');
console.log('   - GoPro');
console.log('   - Photogrammetry deliverables');