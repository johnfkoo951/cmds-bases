/** A key that belongs to the input method, such as the Enter that finishes a Hangul syllable. Safari ends the composition before it sends that key, so only the code 229 gives it away. */
export const composing = (e: { isComposing: boolean; keyCode: number }) => e.isComposing || e.keyCode === 229;
