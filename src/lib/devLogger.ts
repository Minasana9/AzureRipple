const azureroseDevLogEnabled = import.meta.env.DEV;

export function azureroseDevLog(stage: string, payload: unknown) {
  if (!azureroseDevLogEnabled) {
    return;
  }

  console.debug(`[azurerose:${stage}]`, payload);
}
