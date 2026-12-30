/// <reference types="vite/client" />

declare global {
  interface Window {
    __PANGZA_API_DOCS__?: {
      title?: string;
      basePath?: string;
      openapiUrl?: string;
      postmanUrl?: string;
    };
  }
}

export {};
