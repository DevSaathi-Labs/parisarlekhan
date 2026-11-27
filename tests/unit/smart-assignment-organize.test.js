import { describe, it, expect, vi } from 'vitest';
import {
  buildAssignmentManifest,
  reorderManifestPage,
  rotateManifestPage,
  toggleExcludeManifestPage,
  updatePageImageAdjustments,
  resetPageImageAdjustments,
} from '@/operations/smart-assignment.js';

describe('Smart Assignment Organize & Manifest Engine', () => {
  const dummyPdfFile = new File(['%PDF-1.4 dummy'], 'doc.pdf', { type: 'application/pdf' });
  const dummyImgFile1 = new File(['fake image bytes 1'], 'sheet1.jpg', { type: 'image/jpeg' });
  const dummyImgFile2 = new File(['fake image bytes 2'], 'sheet2.png', { type: 'image/png' });

  it('builds a unified page manifest from mixed PDF and image source items', async () => {
    const sourceItems = [
      { id: 'src-pdf-1', file: dummyPdfFile, type: 'pdf' },
      { id: 'src-img-1', file: dummyImgFile1, type: 'image' },
    ];

    // Mock PDF page count lookup returning 3 pages for the PDF
    const mockPdfPageCounter = vi.fn().mockResolvedValue(3);

    const manifest = await buildAssignmentManifest(sourceItems, [], mockPdfPageCounter);

    expect(manifest).toHaveLength(4); // 3 PDF pages + 1 image page

    // Check first PDF page
    expect(manifest[0]).toMatchObject({
      sourceItemId: 'src-pdf-1',
      sourceFile: dummyPdfFile,
      sourceType: 'pdf',
      sourcePageIndex: 1,
      rotationAngle: 0,
      isExcluded: false,
    });
    expect(manifest[0].id).toContain('src-pdf-1');

    // Check third PDF page
    expect(manifest[2]).toMatchObject({
      sourceItemId: 'src-pdf-1',
      sourceFile: dummyPdfFile,
      sourceType: 'pdf',
      sourcePageIndex: 3,
    });

    // Check image page
    expect(manifest[3]).toMatchObject({
      sourceItemId: 'src-img-1',
      sourceFile: dummyImgFile1,
      sourceType: 'image',
      sourcePageIndex: 1,
      rotationAngle: 0,
      isExcluded: false,
      imageAdjustments: {
        brightness: 100,
        contrast: 100,
        cropPercent: { top: 0, bottom: 0, left: 0, right: 0 },
      },
    });
  });

  it('preserves existing ordering, rotations, exclusions, and image adjustments when adding new files', async () => {
    const initialSources = [
      { id: 'src-img-1', file: dummyImgFile1, type: 'image' },
    ];

    let manifest = await buildAssignmentManifest(initialSources, []);
    expect(manifest).toHaveLength(1);

    // Apply rotation and exclusion and adjustments
    manifest = rotateManifestPage(manifest, manifest[0].id, 'cw');
    manifest = updatePageImageAdjustments(manifest, manifest[0].id, { brightness: 120, contrast: 110 });
    manifest = toggleExcludeManifestPage(manifest, manifest[0].id, true);

    expect(manifest[0].rotationAngle).toBe(90);
    expect(manifest[0].imageAdjustments.brightness).toBe(120);
    expect(manifest[0].isExcluded).toBe(true);

    // Add a second file
    const updatedSources = [
      ...initialSources,
      { id: 'src-img-2', file: dummyImgFile2, type: 'image' },
    ];

    const nextManifest = await buildAssignmentManifest(updatedSources, manifest);
    expect(nextManifest).toHaveLength(2);

    // The first item retains its state
    expect(nextManifest[0].id).toBe(manifest[0].id);
    expect(nextManifest[0].rotationAngle).toBe(90);
    expect(nextManifest[0].imageAdjustments.brightness).toBe(120);
    expect(nextManifest[0].isExcluded).toBe(true);

    // The second item is appended with defaults
    expect(nextManifest[1].sourceItemId).toBe('src-img-2');
    expect(nextManifest[1].rotationAngle).toBe(0);
    expect(nextManifest[1].isExcluded).toBe(false);
  });

  it('reorders manifest pages correctly and safely handles boundary cases', () => {
    const pages = [
      { id: 'p1', name: 'Page 1' },
      { id: 'p2', name: 'Page 2' },
      { id: 'p3', name: 'Page 3' },
    ];

    // Move page from index 0 to 2
    const movedDown = reorderManifestPage(pages, 0, 2);
    expect(movedDown.map((p) => p.id)).toEqual(['p2', 'p3', 'p1']);

    // Move page from index 2 to 1
    const movedUp = reorderManifestPage(movedDown, 2, 1);
    expect(movedUp.map((p) => p.id)).toEqual(['p2', 'p1', 'p3']);

    // Invalid index boundaries return original shallow copy unchanged
    expect(reorderManifestPage(pages, -1, 2)).toEqual(pages);
    expect(reorderManifestPage(pages, 0, 5)).toEqual(pages);
    expect(reorderManifestPage(pages, 1, 1)).toEqual(pages);
  });

  it('rotates manifest pages clockwise and counter-clockwise in 90-degree steps', () => {
    const pages = [
      { id: 'p1', rotationAngle: 0 },
      { id: 'p2', rotationAngle: 270 },
    ];

    // Clockwise (+90)
    let updated = rotateManifestPage(pages, 'p1', 'cw');
    expect(updated[0].rotationAngle).toBe(90);

    updated = rotateManifestPage(updated, 'p1', 'cw');
    expect(updated[0].rotationAngle).toBe(180);

    // Counter-clockwise (-90)
    updated = rotateManifestPage(updated, 'p1', 'ccw');
    expect(updated[0].rotationAngle).toBe(90);

    // Counter-clockwise wrapping from 0 to 270
    const wrapped = rotateManifestPage([{ id: 'p1', rotationAngle: 0 }], 'p1', 'ccw');
    expect(wrapped[0].rotationAngle).toBe(270);
  });

  it('excludes and restores (undoes exclusion) pages cleanly', () => {
    const pages = [
      { id: 'p1', isExcluded: false },
      { id: 'p2', isExcluded: false },
    ];

    const excluded = toggleExcludeManifestPage(pages, 'p1', true);
    expect(excluded[0].isExcluded).toBe(true);
    expect(excluded[1].isExcluded).toBe(false);

    const restored = toggleExcludeManifestPage(excluded, 'p1', false);
    expect(restored[0].isExcluded).toBe(false);
  });

  it('updates and resets image adjustments for image pages', () => {
    const pages = [
      {
        id: 'img1',
        sourceType: 'image',
        imageAdjustments: {
          brightness: 100,
          contrast: 100,
          cropPercent: { top: 0, bottom: 0, left: 0, right: 0 },
        },
      },
    ];

    const updated = updatePageImageAdjustments(pages, 'img1', {
      brightness: 130,
      contrast: 110,
      cropPercent: { top: 5, bottom: 5, left: 0, right: 0 },
    });

    expect(updated[0].imageAdjustments.brightness).toBe(130);
    expect(updated[0].imageAdjustments.contrast).toBe(110);
    expect(updated[0].imageAdjustments.cropPercent.top).toBe(5);

    const reset = resetPageImageAdjustments(updated, 'img1');
    expect(reset[0].imageAdjustments).toEqual({
      brightness: 100,
      contrast: 100,
      cropPercent: { top: 0, bottom: 0, left: 0, right: 0 },
    });
  });

  it('leaves source File objects completely immutable throughout all operations', () => {
    const originalFile = new File(['content'], 'test.png', { type: 'image/png' });
    const originalSize = originalFile.size;
    const originalName = originalFile.name;

    const pages = [
      {
        id: 'p1',
        sourceFile: originalFile,
        sourceType: 'image',
        rotationAngle: 0,
        isExcluded: false,
        imageAdjustments: { brightness: 100, contrast: 100, cropPercent: { top: 0, bottom: 0, left: 0, right: 0 } },
      },
    ];

    const reordered = reorderManifestPage(pages, 0, 0);
    const rotated = rotateManifestPage(reordered, 'p1', 'cw');
    const adjusted = updatePageImageAdjustments(rotated, 'p1', { brightness: 150 });
    const excluded = toggleExcludeManifestPage(adjusted, 'p1', true);

    expect(originalFile.size).toBe(originalSize);
    expect(originalFile.name).toBe(originalName);
    expect(excluded[0].sourceFile).toBe(originalFile);
  });
});
