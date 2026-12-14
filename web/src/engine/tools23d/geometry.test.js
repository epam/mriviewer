import { vi } from 'vitest';
import { MeshBasicMaterial, Scene } from 'three';
import Line2D from './line2d';
import Circle2D from './circle2d';
import MeshText2D from './meshtext2d';
import CanvasText from './canvastext';

describe('measurement geometry', () => {
  it('keeps the line width, endpoints and triangle winding', () => {
    const line = new Line2D(new Scene(), 0.1, 0, 0, 1, 0, new MeshBasicMaterial());
    const geometry = line.getRenderObject().geometry;
    geometry.computeBoundingBox();
    expect(geometry.boundingBox.min.x).toBe(0);
    expect(geometry.boundingBox.max.x).toBe(1);
    expect(geometry.boundingBox.min.y).toBeCloseTo(-0.1);
    expect(geometry.boundingBox.max.y).toBeCloseTo(0.1);
    expect(geometry.getIndex().count).toBe(6);
    expect(geometry.getAttribute('normal').getZ(0)).toBeCloseTo(1);
  });

  it('closes the circle ring at its starting vertices', () => {
    const circle = new Circle2D(new Scene(), 0.01, 0, 0, 0.1, 0.1, { m_material: new MeshBasicMaterial() });
    const geometry = circle.getRenderObject().geometry;
    const vertices = geometry.getAttribute('position').count;
    const indices = Array.from(geometry.getIndex().array);
    expect(indices.length).toBe(vertices * 3);
    expect(indices.slice(-6)).toEqual([vertices - 2, vertices - 1, 1, 1, 0, vertices - 2]);
    expect(geometry.getAttribute('normal').getZ(0)).toBeCloseTo(1);
  });

  it('preserves text alignment and cropped texture coordinates', () => {
    const context = { fillRect() {}, fillText() {}, measureText: () => ({ width: 48 }) };
    const canvas = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context);
    const fontHeight = vi.spyOn(CanvasText, 'getFontHeight').mockReturnValue(24);
    try {
      const text = new MeshText2D('1 mm');
      text.updateText(0, 0, 0.2, MeshText2D.ALIGN_LEFT, MeshText2D.ALIGN_TOP, '#000', '#fff');
      const geometry = text.m_mesh.geometry;
      geometry.computeBoundingBox();
      expect(geometry.boundingBox.max.x).toBeCloseTo(0.4);
      expect(geometry.boundingBox.min.y).toBeCloseTo(-0.2);
      expect(Array.from(geometry.getAttribute('uv').array)).toEqual([0, 0.25, 0.75, 0.25, 0, 1, 0.75, 1]);
      expect(geometry.getIndex().count).toBe(6);
    } finally {
      canvas.mockRestore();
      fontHeight.mockRestore();
    }
  });
});
