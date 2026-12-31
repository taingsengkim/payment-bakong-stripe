const MAX_BYTES = 5 * 1024 * 1024;

export const photoProblem = (file) => (file.size > MAX_BYTES ? "The image must be 5 MB or smaller." : "");
