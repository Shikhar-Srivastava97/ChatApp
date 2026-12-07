export function arrayBufferToBase64(buffer) {
  if (!buffer) return "";
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function base64ToArrayBuffer(base64) {
  if (!base64) return new ArrayBuffer(0);
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export function binaryStringToBase64(binaryStr) {
  if (!binaryStr) return "";
  return btoa(binaryStr);
}

export function base64ToBinaryString(base64) {
  if (!base64) return "";
  return atob(base64);
}

export function utf8ToArrayBuffer(text) {
  const encoded = new TextEncoder().encode(text);
  return encoded.buffer.slice(
    encoded.byteOffset,
    encoded.byteOffset + encoded.byteLength
  );
}

export function arrayBufferToUtf8(buffer) {
  return new TextDecoder().decode(new Uint8Array(buffer));
}

export function buffersEqual(bufA, bufB) {
  if (!bufA || !bufB) return false;
  const a = new Uint8Array(bufA);
  const b = new Uint8Array(bufB);
  if (a.byteLength !== b.byteLength) return false;
  for (let i = 0; i < a.byteLength; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}
