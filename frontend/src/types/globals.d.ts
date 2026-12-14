type GooglePickerData = {
  action: string;
  docs?: Array<{ id: string; name: string }>;
};

declare global {
  interface Window {
    Dropbox?: { choose: (opts: unknown) => void };
    gapi?: { load: (api: string, cb: () => void) => void };
    google?: {
      accounts: {
        id: {
          initialize: (config: object) => void;
          renderButton: (el: HTMLElement | null, config: object) => void;
        };
        oauth2: {
          initTokenClient: (opts: unknown) => { requestAccessToken: () => void };
        };
      };
      picker: {
        PickerBuilder: new () => {
          addView(v: unknown): unknown;
          setOAuthToken(t: string): unknown;
          setDeveloperKey(k: string): unknown;
          setCallback(cb: (d: GooglePickerData) => void): unknown;
          build(): { setVisible(v: boolean): void };
        };
        ViewId: { DOCS: unknown };
        Action: { PICKED: string; CANCEL: string };
      };
    };
  }
}

export {};
