// A new ID for one attempt at a request the server must apply only once,
// such as redeeming a product (api.md §6.8): a retry sends the same ID, and
// the server returns the first result. It only has to be unique, not secret,
// so where the platform has no crypto.randomUUID (React Native, for one), a
// version 4 UUID from Math.random is enough.
export function newRequestId(): string {
  const platform = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (typeof platform?.randomUUID === 'function') return platform.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (character) => {
    const value = Math.floor(Math.random() * 16);
    return (character === 'x' ? value : (value & 0x3) | 0x8).toString(16);
  });
}
