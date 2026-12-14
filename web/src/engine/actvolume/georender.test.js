import { BoxGeometry, BufferGeometry, Float32BufferAttribute } from 'three';
import GeoRender from './georender';

describe('GeoRender buffer geometry conversion', () => {
  it.each([false, true])('welds box seams into a closed mesh (non-indexed: %s)', (nonIndexed) => {
    const box = new BoxGeometry(2, 2, 2);
    const geometry = new GeoRender();
    geometry.fromBufferGeometry(nonIndexed ? box.toNonIndexed() : box);

    expect(geometry.m_numVertices).toBe(8);
    expect(geometry.m_numTriangles).toBe(12);
    const edges = new Map();
    for (let i = 0; i < geometry.m_indices.length; i += 3) {
      const triangle = Array.from(geometry.m_indices.slice(i, i + 3));
      for (let j = 0; j < 3; j++) {
        const key = [triangle[j], triangle[(j + 1) % 3]].sort((a, b) => a - b).join(':');
        edges.set(key, (edges.get(key) || 0) + 1);
      }
    }
    expect(Array.from(edges.values()).every((uses) => uses === 2)).toBe(true);
  });

  it('preserves the old welding precision and discards collapsed triangles', () => {
    const source = new BufferGeometry();
    source.setAttribute('position', new Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0, 0.00001, 0, 0], 3));
    source.setIndex([0, 1, 2, 0, 3, 1]);
    const geometry = new GeoRender();
    geometry.fromBufferGeometry(source);

    expect(geometry.m_numVertices).toBe(3);
    expect(Array.from(geometry.m_indices)).toEqual([0, 1, 2]);
    expect(Array.from(geometry.m_vertices)).toEqual([0, 0, 0, 1, 1, 0, 0, 1, 0, 1, 0, 1]);
  });
});
