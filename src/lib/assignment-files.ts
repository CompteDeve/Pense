/** Fichiers acceptés dans un devoir : PDF ou image (utilisable côté client et serveur). */
export const ASSIGNMENT_FILE_EXTENSIONS = ["pdf", "png", "jpg", "jpeg", "webp", "gif"];
export const ASSIGNMENT_FILE_ACCEPT = "application/pdf,image/png,image/jpeg,image/webp,image/gif,.pdf,.png,.jpg,.jpeg,.webp,.gif";
export const MAX_ASSIGNMENT_FILE_MB = 10;

export function assignmentFileExtension(name: string) {
  const i = name.lastIndexOf(".");
  return i >= 0 ? name.slice(i + 1).toLowerCase() : "";
}

export function isAcceptedAssignmentFile(name: string) {
  return ASSIGNMENT_FILE_EXTENSIONS.includes(assignmentFileExtension(name));
}

export function isImageFile(mimeOrName: string) {
  return /^image\//.test(mimeOrName) || /\.(png|jpe?g|webp|gif)$/i.test(mimeOrName);
}
