declare const AOTH_DEV: boolean;
/** True only in development builds (angular.json `define`); production builds strip dev tools. */
export const DEV: boolean = typeof AOTH_DEV !== 'undefined' && AOTH_DEV;
