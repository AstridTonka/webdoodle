// Keep the snapshot and its revision in one atomic localStorage write.
export function decodeProjectDraft(serialized, normalize) {
  const raw = JSON.parse(serialized),
    wrapped = raw?.cacheVersion === 1 && raw.project;
  return {
    project: normalize(wrapped ? raw.project : raw),
    id: wrapped && /^[\w-]{1,100}$/.test(raw.id || '') ? raw.id : '',
    updatedAt: wrapped && Number.isSafeInteger(raw.updatedAt) && raw.updatedAt > 0 ? raw.updatedAt : 0
  };
}
export const encodeProjectDraft = (project, id, updatedAt) => JSON.stringify({cacheVersion: 1, id, updatedAt, project});
export const preferLocalDraft = (local, archived) =>
  local.updatedAt > (archived.updatedAt || 0) ||
  (local.project.wizardDraft?.savedAt || 0) > (archived.project.wizardDraft?.savedAt || 0);
