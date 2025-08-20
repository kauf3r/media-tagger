# Device Detection Documentation

This document tracks device detection patterns for improving accuracy with your specific equipment. Fill in the sections below with real examples from your devices.

## Current Detection Logic

The app detects device families using:
1. **EXIF Make/Model** - Camera manufacturer and model from metadata
2. **Filename Patterns** - Standard naming conventions from each device
3. **Confidence Scoring** - How certain the detection is (0.1 to 0.95)

## Your Device Inventory

### DJI Mavic 4 Pro
**Current Detection**: Would likely be detected as 'mavic' with high confidence

**Examples Needed**: Please add your actual filenames below
```
[ ] DJI_XXXX.MP4 (video)
[ ] DJI_XXXX.DNG (raw photo)  
[ ] DJI_XXXX.JPG (processed photo)
[ ] Other patterns: _______________
```

**EXIF Make/Model Expected**:
- Make: DJI
- Model: Mavic 4 Pro (or similar)

**Issues to Watch**:
- Distinguishing from older Mavic models
- Different file formats (DNG vs JPG)
- Litchi or other app naming differences

### DJI Mavic Mini 3 Pro  
**Current Detection**: Should be detected as 'mini3' with high confidence

**Examples Needed**: Please add your actual filenames below
```
[ ] DJI_XXXX.MP4 (video)
[ ] DJI_XXXX.DNG (raw photo)
[ ] DJI_XXXX.JPG (processed photo)  
[ ] Other patterns: _______________
```

**EXIF Make/Model Expected**:
- Make: DJI
- Model: Mini 3 Pro (or similar)

**Issues to Watch**:
- Overlapping filename patterns with Mavic 4 Pro
- Need to rely more on EXIF model field

### iPhone
**Current Detection**: Detected as 'iphone' via Apple EXIF and IMG_/VID_ patterns

**Examples Needed**: Please add filenames from different iPhone models
```
iPhone 15 Pro:
[ ] IMG_XXXX.HEIC (photo)
[ ] IMG_XXXX.MOV (Live Photo video component)
[ ] VID_XXXX.MOV (video)

iPhone 14/13/12:
[ ] IMG_XXXX.HEIC
[ ] VID_XXXX.MOV

Edited exports:
[ ] ProRAW/ProRes patterns: _______________
```

**EXIF Make/Model Expected**:
- Make: Apple
- Model: iPhone XX Pro, iPhone XX

### GoPro
**Current Detection**: Detected as 'gopro' via filename patterns (GX*, GH*, GP*)

**Examples Needed**: Please add your actual GoPro filenames
```
[ ] GXXXXXXX.MP4 (video)
[ ] GHXXXXXX.JPG (photo)
[ ] GPXXXXXX.MP4 (other format)
[ ] TimeWarp/Hyperlapse: _______________
[ ] Other modes: _______________
```

**EXIF Make/Model Expected**:
- Make: GoPro
- Model: HERO XX

**Issues to Watch**:
- Different modes (TimeWarp, Slow-Mo, etc.)
- GoPro Labs firmware custom naming

### Photogrammetry Deliverables
**Current Detection**: Likely detected as 'unknown' - needs new category

**Examples Needed**: Please add export patterns from photogrammetry software
```
Metashape/PhotoScan exports:
[ ] Orthomosaic: _______________
[ ] Point cloud: _______________
[ ] DSM/DTM: _______________

Pix4D exports:
[ ] _______________

DroneDeploy exports:
[ ] _______________

Other software:
[ ] _______________
```

**Proposed Detection**:
- New device family: 'photogrammetry' or 'processed'
- Detect by filename patterns and lack of camera EXIF

## Testing Your Examples

Once you fill in examples above, run this command to test detection:

```bash
cd media-tagger
node -e "
const { detectDevice } = require('./dist/lib/media/normalize.js');
const testFiles = [
  'YOUR_FILENAME_HERE.MP4',
  // Add more examples
];
testFiles.forEach(filename => {
  const result = detectDevice({}, filename);
  console.log(\`\${filename} -> \${result.family} (confidence: \${result.confidence})\`);
});
"
```

## Improvement Opportunities

### Mavic Model Distinction
Currently both Mavic 4 Pro and Mini 3 Pro might be detected generically. We could:
- Check specific model strings in EXIF
- Add new device families: 'mavic4pro', 'mini3pro'
- Use filename sequence patterns

### Photogrammetry Support
Add new detection category:
- Detect common export patterns
- Recognize processed vs raw imagery
- Handle GeoTIFF and other formats

### Confidence Improvements
- Higher confidence when EXIF + filename agree
- Lower confidence for ambiguous cases
- User feedback loop for corrections

## Current Detection Patterns (Reference)

```javascript
// DJI devices
if (make.includes('dji') || file.startsWith('dji_')) {
  if (model.includes('mavic') || file.includes('mavic')) {
    return { family: 'mavic', model: exif.model, confidence: 0.95 }
  }
  if (model.includes('mini') || file.includes('mini')) {
    return { family: 'mini3', model: exif.model, confidence: 0.95 }
  }
  return { family: 'mavic', model: exif.model, confidence: 0.8 }
}

// GoPro devices  
if (make.includes('gopro') || file.startsWith('gx') || file.startsWith('gh') || file.startsWith('gp')) {
  return { family: 'gopro', model: exif.model, confidence: 0.95 }
}

// iPhone devices
if (make.includes('apple') || model.includes('iphone') || file.startsWith('img_') || file.startsWith('vid_')) {
  return { family: 'iphone', model: exif.model, confidence: 0.9 }
}
```

## Next Steps

1. **Fill in your actual filenames** in the sections above
2. **Run the test script** to see current detection results  
3. **Note any misdetections** or areas for improvement
4. **Update detection logic** based on real patterns
5. **Add photogrammetry support** if needed

## Notes

- Detection happens during ingest, so improvements require re-processing
- Normalized filenames include device family: `YYYYMMDD_HHMMSSZ_{device}_{project}_{seq}.ext`
- Device family affects thumbnail generation and filtering in library