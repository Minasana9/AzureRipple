const azurerippleDevLogEnabled = import.meta.env.DEV;

export function azurerippleDevLog(stage: string, payload: unknown) {
  if (!azurerippleDevLogEnabled) {
    return;
  }

  console.debug(`[azureripple:${stage}]`, payload);
}
