import { vi } from 'vitest';
import { FileLoader } from 'three';

const mockState = { gl: null, renderer: null };

vi.mock('three', async (importOriginal) => {
  const actual = await importOriginal();
  class FakeWebGLRenderer {
    constructor(params) {
      this.domElement = params.canvas;
      this.renderTargets = [];
      this.renderCalls = 0;
      this.passes = [];
      this.state = { buffers: { depth: { setClear() {} } } };
      this.glStatus = 0;
      mockState.renderer = this;
    }
    getContext() {
      return mockState.gl;
    }
    setSize() {}
    setClearColor() {}
    setRenderTarget(target) {
      this.renderTargets.push(target);
      this.target = target;
    }
    clear() {}
    render() {
      this.renderCalls += 1;
      this.passes.push(this.target);
    }
  }
  return { ...actual, WebGLRenderer: FakeWebGLRenderer };
});

vi.mock('./GlSelector', () => ({
  default: class FakeGlSelector {
    createWebGLContext() {
      this.canvas = document.createElement('canvas');
      return mockState.gl;
    }
    getCanvas() {
      return this.canvas;
    }
  },
}));

vi.mock('./orbitcontrol', () => ({
  default: class FakeOrbitControl {
    setMesh() {}
    setWireMesh() {}
  },
}));

vi.mock('./volumeFilter3d', () => ({
  default: class FakeVolumeFilter {
    constructor() {
      this.isVolumeTextureReady = true;
    }
    createUpdatableVolumeTex() {
      return {};
    }
    createTransferFuncTexture() {
      return {};
    }
  },
}));

import VolumeRenderer3d from './VolumeRenderer3d';

const FRAMEBUFFER_COMPLETE = 36053;
const FRAMEBUFFER_INCOMPLETE = 36054;
const SCENE_READY_COUNTER_OK = 5;

const makeGl = ({ webgl2 = true, colorBufferFloat = true, floatLinear = true, framebufferStatus = FRAMEBUFFER_COMPLETE } = {}) => {
  const gl = {
    FRAMEBUFFER: 36160,
    FRAMEBUFFER_COMPLETE,
    checkFramebufferStatus: () => framebufferStatus,
    getExtension: (name) => {
      if (name === 'EXT_color_buffer_float') {
        return colorBufferFloat ? {} : null;
      }
      if (name === 'OES_texture_float_linear') {
        return floatLinear ? {} : null;
      }
      return null;
    },
  };
  if (webgl2) {
    gl.texImage3D = () => {};
  }
  return gl;
};

const makeRenderer = (glOptions) => {
  mockState.gl = glOptions === null ? null : makeGl(glOptions);
  mockState.renderer = null;
  const mount = document.createElement('div');
  return new VolumeRenderer3d({ width: 100, height: 100, mount, curFileDataType: { thresholdIsosurf: 0.5 } });
};

const BOX = { x: 1, y: 1, z: 1 };
const NON_EMPTY_MIN = { x: 0, y: 0, z: 0 };
const NON_EMPTY_MAX = { x: 1, y: 1, z: 1 };

const markMaterialsReady = (renderer) => {
  renderer.planeGeometry = {};
  renderer.matVolumeRender = {};
  renderer.matBF = {};
  renderer.matFF = {};
  renderer.matRenderToTexture = {};
  renderer.sceneReadyCounter = SCENE_READY_COUNTER_OK;
};

describe('VolumeRenderer3d render pipeline', () => {
  it.each([false, true])('selects full-volume mode regardless of shader load order (reverse: %s)', (reverse) => {
    const pending = [];
    const load = vi.spyOn(FileLoader.prototype, 'load').mockImplementation((_url, onLoad) => pending.push(onLoad));
    try {
      const renderer = makeRenderer({});
      renderer.initWithVolume({ m_xDim: 4, m_yDim: 4, m_zDim: 4 }, BOX, NON_EMPTY_MIN, NON_EMPTY_MAX, false, true);
      while (pending.length) {
        const onLoad = reverse ? pending.pop() : pending.shift();
        onLoad('void main() {}');
      }
      expect(renderer.isReadyToRender()).toBe(true);
      expect(renderer.matVolumeRender.defines.isoRenderFlag).toBe(3);
      expect(renderer.matRenderToTexture.defines.isoRenderFlag).toBe(3);
    } finally {
      load.mockRestore();
    }
  });

  it('initializes a volume and renders each pass into its intended target', () => {
    // Exercise real Three.js geometry and materials; only GPU work and shader I/O are stubbed.
    const load = vi.spyOn(FileLoader.prototype, 'load').mockImplementation((_url, onLoad) => onLoad('void main() {}'));
    try {
      const renderer = makeRenderer({});
      renderer.initWithVolume({ m_xDim: 4, m_yDim: 4, m_zDim: 4 }, BOX, NON_EMPTY_MIN, NON_EMPTY_MAX, false, false);

      expect(renderer.isReadyToRender()).toBe(true);
      expect(renderer.geometry.getAttribute('uvw').count).toBe(36);
      expect(renderer.matWireFrame.uniforms.texBF.value).toBe(renderer.bfTexture.texture);
      renderer.render();

      expect(renderer.camera.matrixWorld.elements[14]).toBeCloseTo(1.5);
      expect(mockState.renderer.passes).toEqual([
        renderer.bfTexture,
        renderer.ffTexture,
        renderer.ffTexture,
        renderer.renderToTexture,
        null,
      ]);
      expect(renderer.canvas3d.dataset.renderReady).toBe('true');
    } finally {
      load.mockRestore();
    }
  });

  it('waits for volume filtering and clip geometry before drawing the scene', () => {
    const renderer = makeRenderer({});
    markMaterialsReady(renderer);
    renderer.volumeUpdater = { isVolumeTextureReady: false };
    expect(renderer.isReadyToRender()).toBe(false);
    renderer.volumeUpdater.isVolumeTextureReady = true;
    expect(renderer.isReadyToRender()).toBe(true);
    renderer.planeGeometry = null;
    expect(renderer.isReadyToRender()).toBe(false);
  });

  it('does not draw while one shader is missing, and reports it after the timeout', () => {
    const renderer = makeRenderer({});
    markMaterialsReady(renderer);
    renderer.sceneReadyCounter = SCENE_READY_COUNTER_OK - 1;
    renderer.render();
    expect(mockState.renderer.renderCalls).toBe(0);
    expect(renderer.getRenderErrorReason()).toBeNull();

    renderer.sceneReadyStartTime = Date.now() - 60000;
    renderer.render();
    expect(mockState.renderer.renderCalls).toBe(0);
    expect(renderer.getRenderErrorReason()).toBe('shader');
  });

  it('reports a shader timeout when volume filtering never finishes', () => {
    const renderer = makeRenderer({});
    markMaterialsReady(renderer);
    renderer.volumeUpdater = { isVolumeTextureReady: false };
    renderer.sceneReadyStartTime = Date.now() - 60000;
    renderer.render();
    expect(renderer.getRenderErrorReason()).toBe('shader');
    expect(mockState.renderer.renderCalls).toBe(0);
  });
});

describe('VolumeRenderer3d capability gate', () => {
  it('skips the WebGL2-only renderer on WebGL1 and tolerates interaction with the error view', () => {
    const renderer = makeRenderer({ webgl2: false });
    expect(mockState.renderer).toBeNull();
    expect(renderer.screenshot()).toBeNull();
    expect(() => {
      renderer.onMouseDown(0, 0);
      renderer.onMouseMove(1, 1);
      renderer.onMouseUp(1, 1);
      renderer.onMouseWheel({ deltaY: 1 });
      renderer.resetPosition();
      renderer.setEraserMode(true);
      renderer.undoEraser();
    }).not.toThrow();
    expect(renderer.getRenderErrorReason()).toBe('webgl2');
  });

  it.each([
    ['a browser without any WebGL context', null, 'webgl2'],
    ['a WebGL1 context', { webgl2: false }, 'webgl2'],
    ['a context without EXT_color_buffer_float', { colorBufferFloat: false }, 'colorBufferFloat'],
    ['a context without OES_texture_float_linear', { floatLinear: false }, 'floatLinear'],
  ])('reports the reason and builds nothing in initWithVolume for %s', (_name, glOptions, reason) => {
    const renderer = makeRenderer(glOptions);

    expect(renderer.getRenderErrorReason()).toBe(reason);
    expect(() => renderer.initWithVolume({}, BOX, NON_EMPTY_MIN, NON_EMPTY_MAX, false, false)).not.toThrow();

    expect(renderer.getRenderErrorReason()).toBe(reason);
    expect(renderer.matBF).toBeNull();
    expect(renderer.matFF).toBeNull();
    expect(renderer.matVolumeRender).toBeNull();
    expect(renderer.bfTexture).toBeNull();
    expect(renderer.isReadyToRender()).toBe(false);
  });
});

describe('VolumeRenderer3d framebuffer check', () => {
  it('stops rendering and reports framebuffer when the target is incomplete', () => {
    const renderer = makeRenderer({ framebufferStatus: FRAMEBUFFER_INCOMPLETE });
    renderer.bfTexture = { id: 'bf' };
    markMaterialsReady(renderer);

    renderer.render();

    expect(renderer.checkFrameBufferMode).toBe(2);
    expect(renderer.getRenderErrorReason()).toBe('framebuffer');
    expect(mockState.renderer.renderCalls).toBe(0);
    expect(mockState.renderer.renderTargets).toEqual([renderer.bfTexture, null]);
  });

  it('does not check again after a failure', () => {
    const renderer = makeRenderer({ framebufferStatus: FRAMEBUFFER_INCOMPLETE });
    renderer.bfTexture = { id: 'bf' };
    markMaterialsReady(renderer);

    renderer.render();
    renderer.render();

    expect(mockState.renderer.renderTargets).toEqual([renderer.bfTexture, null]);
  });
});

describe('VolumeRenderer3d ready timeout', () => {
  it('reports shader when the scene never becomes ready within the timeout', () => {
    const renderer = makeRenderer({});
    renderer.sceneReadyStartTime = Date.now() - 60000;

    renderer.render();

    expect(renderer.getRenderErrorReason()).toBe('shader');
  });

  it('stays silent while the scene is still within the timeout', () => {
    const renderer = makeRenderer({});
    renderer.sceneReadyStartTime = Date.now();

    renderer.render();

    expect(renderer.getRenderErrorReason()).toBeNull();
  });

  it('does not overwrite a capability error with a shader error', () => {
    const renderer = makeRenderer({ colorBufferFloat: false });
    renderer.sceneReadyStartTime = Date.now() - 60000;

    renderer.render();

    expect(renderer.getRenderErrorReason()).toBe('colorBufferFloat');
  });
});
