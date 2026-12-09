export type FaceErrorKey =
  'faces.error.faceCount' | 'faces.error.duplicate' | 'faces.error.image' | 'faces.error.retry';

export function faceErrorKey(status?: number): FaceErrorKey {
  switch (status) {
    case 422:
      return 'faces.error.faceCount';
    case 409:
      return 'faces.error.duplicate';
    case 400:
    case 413:
      return 'faces.error.image';
    default:
      return 'faces.error.retry';
  }
}
