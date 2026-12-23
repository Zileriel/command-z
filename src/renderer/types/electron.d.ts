interface Window {
  electronAPI: import("../../sdk/index.ts").Host & {
    onShown: (listener: () => void) => () => void;
  };
}
