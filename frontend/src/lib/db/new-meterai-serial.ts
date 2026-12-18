/* Simulated e-meterai serial: long and random, because the server keeps serials unique (6 to 40 of A-Z, 0-9 and '-').
   Call it from an event handler, never while rendering (it is random). */
export const newMeteraiSerial = () => {
  const hex = [...crypto.getRandomValues(new Uint8Array(4))].map((b) => b.toString(16).padStart(2, '0')).join('')
  return `SIM-${Date.now().toString(36)}-${hex}`.toUpperCase()
}
