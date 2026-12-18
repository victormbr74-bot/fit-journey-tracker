export const json = <T>(status: number, payload: T): T => {
  if (status >= 400) {
    const error = payload as { error?: string; details?: string };
    throw new Error(error.error || 'Request failed');
  }
  return payload;
};
