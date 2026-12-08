import createClient, { type ApiClient, type RegisterData } from "./client";
export interface StoreApi {
  client: ApiClient;
  readonly isAuthenticated: boolean;
  login(username: string, password: string): Promise<void>;
  register(data: RegisterData): Promise<void>;
  logout(): Promise<void>;
  deleteAccount(password: string): Promise<void>;
}

function createStore(): StoreApi {
  const client = createClient();

  const broadcast = () => {
    // Custom event to signal auth state toggles within same tab
    window.dispatchEvent(new Event("auth-changed"));
  };

  async function login(username: string, password: string) {
    await client.login(username, password);
    broadcast();
  }

  // No auto-login: the new account has to verify its email first.
  async function register(data: RegisterData) {
    await client.register(data);
  }

  async function logout() {
    await client.logout();
    broadcast();
  }

  // Ends with a full page load of the landing page, which also drops any of
  // the deleted account's data cached in memory.
  async function deleteAccount(password: string) {
    await client.deleteAccount(password);
    window.location.replace("/?account-deleted");
  }

  return {
    client,
    get isAuthenticated() {
      return client.hasToken;
    },
    login,
    register,
    logout,
    deleteAccount,
  };
}

export default createStore;
