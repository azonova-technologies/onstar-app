/** How a share ended: the sheet was used, the link was copied instead, the viewer closed it, or nothing worked. */
export type ShareResult = 'shared' | 'copied' | 'cancelled' | 'failed';
