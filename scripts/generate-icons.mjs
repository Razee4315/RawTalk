/**
 * Script to generate all Tauri icon sizes from logo.svg
 * Run with: node scripts/generate-icons.mjs
 */

import sharp from 'sharp';
import { writeFile, mkdir } from 'fs/promises';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const ICONS_DIR = join(ROOT, 'src-tauri', 'icons');
const SVG_PATH = join(ROOT, '..', 'logo.svg');

// Icon sizes required by Tauri
const ICON_SIZES = [
    { name: '32x32.png', size: 32 },
    { name: '128x128.png', size: 128 },
    { name: '128x128@2x.png', size: 256 },
    { name: 'icon.png', size: 512 },
    // Windows Store icons
    { name: 'Square30x30Logo.png', size: 30 },
    { name: 'Square44x44Logo.png', size: 44 },
    { name: 'Square71x71Logo.png', size: 71 },
    { name: 'Square89x89Logo.png', size: 89 },
    { name: 'Square107x107Logo.png', size: 107 },
    { name: 'Square142x142Logo.png', size: 142 },
    { name: 'Square150x150Logo.png', size: 150 },
    { name: 'Square284x284Logo.png', size: 284 },
    { name: 'Square310x310Logo.png', size: 310 },
    { name: 'StoreLogo.png', size: 50 },
];

async function generateIcons() {
    console.log('🎨 Generating icons from logo.svg...\n');

    try {
        // Ensure icons directory exists
        await mkdir(ICONS_DIR, { recursive: true });

        // Generate each PNG size
        for (const { name, size } of ICON_SIZES) {
            const outputPath = join(ICONS_DIR, name);
            await sharp(SVG_PATH)
                .resize(size, size, {
                    fit: 'contain',
                    background: { r: 0, g: 0, b: 0, alpha: 0 }
                })
                .png()
                .toFile(outputPath);
            console.log(`✓ Generated ${name} (${size}x${size})`);
        }

        // Generate ICO file (Windows)
        // ICO contains multiple sizes: 16, 32, 48, 256
        const icoSizes = [16, 32, 48, 256];
        const icoBuffers = await Promise.all(
            icoSizes.map(size =>
                sharp(SVG_PATH)
                    .resize(size, size, {
                        fit: 'contain',
                        background: { r: 0, g: 0, b: 0, alpha: 0 }
                    })
                    .png()
                    .toBuffer()
            )
        );

        // Create ICO file manually (simple implementation)
        const icoBuffer = await createIco(icoBuffers, icoSizes);
        await writeFile(join(ICONS_DIR, 'icon.ico'), icoBuffer);
        console.log(`✓ Generated icon.ico`);

        // Generate ICNS for macOS (simplified - just copy 512px as base)
        const icnsPath = join(ICONS_DIR, 'icon.icns');
        // Note: For proper ICNS, you'd need a library or tool
        // For now, we'll generate a large PNG that can be converted
        console.log(`ℹ For macOS icon.icns, use: iconutil -c icns icon.iconset`);

        console.log('\n✅ Icon generation complete!');
    } catch (error) {
        console.error('Error generating icons:', error);
        process.exit(1);
    }
}

// Simple ICO file creator
async function createIco(pngBuffers, sizes) {
    // ICO header
    const header = Buffer.alloc(6);
    header.writeUInt16LE(0, 0); // Reserved
    header.writeUInt16LE(1, 2); // ICO type
    header.writeUInt16LE(pngBuffers.length, 4); // Number of images

    // Calculate offsets
    let offset = 6 + (16 * pngBuffers.length);
    const entries = [];
    const imageData = [];

    for (let i = 0; i < pngBuffers.length; i++) {
        const png = pngBuffers[i];
        const size = sizes[i];

        // ICO directory entry (16 bytes)
        const entry = Buffer.alloc(16);
        entry.writeUInt8(size === 256 ? 0 : size, 0); // Width (0 = 256)
        entry.writeUInt8(size === 256 ? 0 : size, 1); // Height (0 = 256)
        entry.writeUInt8(0, 2); // Color palette
        entry.writeUInt8(0, 3); // Reserved
        entry.writeUInt16LE(1, 4); // Color planes
        entry.writeUInt16LE(32, 6); // Bits per pixel
        entry.writeUInt32LE(png.length, 8); // Image size
        entry.writeUInt32LE(offset, 12); // Offset

        entries.push(entry);
        imageData.push(png);
        offset += png.length;
    }

    return Buffer.concat([header, ...entries, ...imageData]);
}

generateIcons();
