export type ReasoningDepth = 'fast' | 'balanced' | 'deep';

export type SidebarView = 'chat' | 'explore' | 'images';

export interface Attachment {
  id: string;
  name: string;
  mimeType: string;
  data: string; // base64 without data: prefix
  previewUrl: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
  attachments?: Attachment[];
  error?: string;
  reasoningDepth?: ReasoningDepth;
}

export interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
  pinned?: boolean;
  assistantId?: string;
  assistantName?: string;
  systemInstruction?: string;
}

export interface ExploreAssistant {
  id: string;
  name: string;
  category: 'Engineering' | 'Research' | 'Writing' | 'Strategy' | 'Design';
  summary: string;
  systemInstruction: string;
  starterPrompts: string[];
}

export type ImageAspectRatio = '1:1' | '16:9' | '4:3' | '3:4';

export type ImageStylePreset =
  | 'Futuristic Concept'
  | 'Isometric Technical'
  | 'Minimalist Geometric'
  | 'Editorial Illustration'
  | 'Cybernetic Emblem';

export interface GeneratedVisual {
  id: string;
  prompt: string;
  title: string;
  description: string;
  style: ImageStylePreset;
  aspectRatio: ImageAspectRatio;
  svgMarkup: string;
  palette: string[];
  createdAt: number;
}
