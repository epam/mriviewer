/**
 * Accept only the assertion that documents a known bug, never the whole test.
 * Keep setup, working prerequisites and unrelated assertions outside this callback.
 * Once the assertion passes, fail the test so the bug marker must be removed.
 */
export async function expectKnownBug(description, assertion, expectedError = undefined) {
  try {
    await assertion();
  } catch (error) {
    const matches = expectedError
      ? error?.name === expectedError.name && expectedError.message.test(error.message)
      : error?.name === 'AssertionError' || typeof error?.matcherResult?.pass === 'boolean';
    if (!matches) {
      throw error;
    }
    return;
  }
  throw new Error(`Known bug no longer reproduces: ${description}. Remove expectKnownBug and keep the assertion.`);
}
