/** Read at most a small file's worth of text, even when no length is given. */
export const readSmall = async (
  body: ReadableStream<Uint8Array> | null,
  limit: number
): Promise<string | null> => {
  if (body === null) {
    return "";
  }

  // Each UTF-16 unit takes at most three UTF-8 bytes, plus a possible BOM.
  // Leaving the loop early cancels the rest of the stream.
  const bytes = new Uint8Array(3 * limit + 3);
  let used = 0;

  for await (const chunk of body) {
    if (chunk.byteLength > bytes.length - used) {
      return null;
    }

    bytes.set(chunk, used);
    used += chunk.byteLength;
  }

  const text = new TextDecoder().decode(bytes.subarray(0, used));

  return text.length <= limit ? text : null;
};
