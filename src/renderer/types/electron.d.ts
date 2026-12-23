interface Window {
  electronAPI: {
    copy: (text: string) => Promise<void>;
    openUrl: (url: string) => Promise<void>;
    hide: () => Promise<void>;
    onShown: (listener: () => void) => () => void;
  };
}
