import type { Box } from '@/utils/faceBox';
import type { RecognizedFace } from '@/utils/punch';

interface RegisteredFace {
  id: number;
  userUniqueId: string;
  createdAt: string;
  box?: Box | null;
  imageUrl?: string | null;
}

interface RecognizeFacesResponse {
  faces: RecognizedFace[];
}

interface RegisterFaceResponse {
  id: number;
  userUniqueId: string;
  box: Box;
}

export type { RegisteredFace, RecognizeFacesResponse, RegisterFaceResponse };
