import { NiftiValidator } from './NiftiValidator';
import LoadResult from '../../LoadResult';

describe('NiftiValidatorTests', () => {
  it('validateBitPix rejects unsupported bitPix with WRONG_HEADER_BITS_PER_PIXEL', () => {
    const validator = new NiftiValidator();
    let received = 'unset';
    const ret = validator.validateBitPix(7, (code) => {
      received = code;
    });

    expect(ret).toBe(false);
    expect(received).toBe(LoadResult.WRONG_HEADER_BITS_PER_PIXEL);
  });

  it('validateBufferSize rejects a too-small buffer with ERROR_TOO_SMALL_DATA_SIZE', () => {
    const validator = new NiftiValidator();
    let received = 'unset';
    const ret = validator.validateBufferSize(4, (code) => {
      received = code;
    });

    expect(ret).toBe(false);
    expect(received).toBe(LoadResult.ERROR_TOO_SMALL_DATA_SIZE);
  });
});
