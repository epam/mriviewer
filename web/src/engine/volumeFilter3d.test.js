import { vi } from 'vitest';
import VolumeFilter3D from './volumeFilter3d';

describe('volume texture readiness', () => {
  it('makes a single-slice texture ready without starting a GPU filter', () => {
    const filter = new VolumeFilter3D();
    const init = vi.spyOn(filter, 'initRenderer');
    const texture = filter.createUpdatableVolumeTex({ m_xDim: 2, m_yDim: 2, m_zDim: 1, m_dataArray: new Uint8Array(4) }, false, null);
    expect(init).not.toHaveBeenCalled();
    expect(filter.isVolumeTextureReady).toBe(true);
    expect(texture.version).toBeGreaterThan(0);
  });

  it('waits for filtered pixels and reads them from the offscreen target', () => {
    const filter = new VolumeFilter3D();
    vi.spyOn(filter, 'initRenderer').mockImplementation(() => {});
    filter.createUpdatableVolumeTex({ m_xDim: 1, m_yDim: 1, m_zDim: 3, m_dataArray: new Uint8Array(3) }, false, null);
    expect(filter.isVolumeTextureReady).toBe(false);
    let target = null;
    filter.material = { uniforms: { blurSigma: {}, curZ: {} } };
    filter.rendererBlur = {
      setRenderTarget(value) {
        target = value;
      },
      render() {},
      getContext: () => ({
        readPixels(_x, _y, _width, _height, _format, _type, pixels) {
          expect(target).toBe(filter.bufferTexture);
          pixels[0] = 42;
        },
      }),
    };
    filter.setVolumeTexture(0.8);
    expect(filter.isVolumeTextureReady).toBe(true);
    expect(filter.updatableTexture.image.data[1]).toBe(42);
  });
});
