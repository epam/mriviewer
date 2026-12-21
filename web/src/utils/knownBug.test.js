import { expectKnownBug } from '../../e2e-tests/tests/helpers/known-bug';

it('accepts a known assertion failure without accepting unrelated exceptions', async () => {
  await expectKnownBug('wrong result', () => expect(1).toBe(2));
  const error = new TypeError('unrelated setup failure');
  await expect(
    expectKnownBug('wrong result', () => {
      throw error;
    })
  ).rejects.toBe(error);
});

it('requires removal of the marker when the known assertion starts passing', async () => {
  await expect(expectKnownBug('fixed result', () => expect(1).toBe(1))).rejects.toThrow('Known bug no longer reproduces');
});

it('allows only the documented exception when a bug currently throws', async () => {
  const expected = { name: 'TypeError', message: /^missing volume$/ };
  await expectKnownBug(
    'missing data',
    () => {
      throw new TypeError('missing volume');
    },
    expected
  );
  const unrelated = new TypeError('different exception');
  await expect(
    expectKnownBug(
      'missing data',
      () => {
        throw unrelated;
      },
      expected
    )
  ).rejects.toBe(unrelated);
  await expect(expectKnownBug('missing data', () => expect(1).toBe(2), expected)).rejects.toThrow();
});

it('recognizes a browser assertion but rejects an ordinary browser error', async () => {
  const assertion = Object.assign(new Error('wrong image'), { matcherResult: { pass: false } });
  await expectKnownBug('wrong image', () => {
    throw assertion;
  });
  const pageError = new Error('page crashed');
  await expect(
    expectKnownBug('wrong image', () => {
      throw pageError;
    })
  ).rejects.toBe(pageError);
});
