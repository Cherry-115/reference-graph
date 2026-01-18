import { useCallback, useEffect, useRef } from 'react';
import type { ExtensionMessage, WebviewMessage } from '../types/messages';

interface VSCodeAPI {
  postMessage: (message: WebviewMessage) => void;
  getState: <T>() => T | undefined;
  setState: <T>(state: T) => void;
}

declare function acquireVsCodeApi(): VSCodeAPI;

let vscodeApi: VSCodeAPI | undefined;

function getVSCodeAPI(): VSCodeAPI {
  if (!vscodeApi) {
    vscodeApi = acquireVsCodeApi();
  }
  return vscodeApi;
}

export function useVSCodeAPI() {
  const apiRef = useRef<VSCodeAPI | null>(null);

  if (!apiRef.current) {
    try {
      apiRef.current = getVSCodeAPI();
    } catch {
      apiRef.current = null;
    }
  }

  const postMessage = useCallback((message: WebviewMessage) => {
    apiRef.current?.postMessage(message);
  }, []);

  return {
    postMessage,
    isInVSCode: apiRef.current !== null,
  };
}

export function useVSCodeMessage(handler: (message: ExtensionMessage) => void) {
  useEffect(() => {
    const listener = (event: MessageEvent<ExtensionMessage>) => {
      handler(event.data);
    };
    window.addEventListener('message', listener);
    return () => window.removeEventListener('message', listener);
  }, [handler]);
}
