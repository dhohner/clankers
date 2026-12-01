// A change in the task folder shows within MAX_STALENESS_MS. A scan runs every
// SCAN_MS and reads the files whose size or modification time changed. A file
// that kept both is read again once its last read is REREAD_MS old, which
// catches an edit that keeps both.

export const SCAN_MS = 2000;
const MAX_STALENESS_MS = 10_000;
const REREAD_MS = MAX_STALENESS_MS - SCAN_MS;

// How many scans in a row may reuse a file's last read.
export const MAX_REUSES = REREAD_MS / SCAN_MS - 1;
