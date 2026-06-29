/* eslint-disable @typescript-eslint/no-explicit-any */

interface GoogleCredentialResponse {
  credential: string;
  select_by?: string;
}

interface GoogleNotification {
  isNotDisplayed?: boolean;
  isSkippedMoment?: boolean;
}

interface GoogleAccountsId {
  initialize(config: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
    context?: string;
    ux_mode?: string;
    login_uri?: string;
    state?: string;
    error_callback?: (error: GoogleNotification) => void;
  }): void;
  prompt(callback?: (notification: GoogleNotification) => void): void;
  renderButton(
    parent: HTMLElement,
    config: {
      type?: string;
      theme?: string;
      size?: string;
      text?: string;
      shape?: string;
      logo_alignment?: string;
      width?: number;
      locale?: string;
    }
  ): void;
  disableAutoSelect(): void;
  revoke(hint: string, callback?: () => void): void;
}

interface GoogleAccountsOAuth2 {
  initCodeClient(config: any): any;
  revoke(hint: string, callback?: () => void): void;
}

interface GoogleAccounts {
  id: GoogleAccountsId;
  oauth2: GoogleAccountsOAuth2;
}

interface Window {
  google?: {
    accounts: GoogleAccounts;
  };
}
