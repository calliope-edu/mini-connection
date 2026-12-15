/**
 * Minimal ZIP file creator using STORE method (no compression).
 * Sufficient for creating Nordic DFU packages.
 */
export interface ZipEntry {
    name: string;
    data: Uint8Array;
}
/**
 * Creates a ZIP file containing the given entries with no compression.
 */
export declare function createZip(entries: ZipEntry[]): Uint8Array;
