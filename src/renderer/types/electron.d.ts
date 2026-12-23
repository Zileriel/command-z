interface Window {
  electronAPI: {
    run: (id: string, input: string) => Promise<void>;
    hide: () => Promise<void>;
    onShown: (listener: () => void) => () => void;
  };
}
