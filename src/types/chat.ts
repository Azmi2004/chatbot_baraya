export type BasaStyle = 'loma' | 'lemes';
export type ChatMode = 'chat' | 'cek_basa';

export interface UploadedImageAttachment {
  dataUrl: string;
  mimeType: string;
  fileName?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  mode?: ChatMode;
  basaStyle?: BasaStyle;
  imageUrl?: string;
  imageMimeType?: string;
  imagePrompt?: string;
  imageSourceLabel?: string;
  imageSourceUrl?: string;
  isGeneratingImage?: boolean;
  timestamp: number;
  isError?: boolean;
  errorDetail?: string;
}

export interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
}

export interface StarterPrompt {
  id: string;
  category: string;
  title: string;
  prompt: string;
}
