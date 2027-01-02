import { invoke } from "@tauri-apps/api/core";

import type { CredentialResolver } from "@nm-nexus/core";

export class TauriCredentialResolver implements CredentialResolver {
  async getCredential(reference: string): Promise<string | undefined> {
    const credential = await invoke<string | null>("get_credential", {
      reference,
    });

    return credential ?? undefined;
  }

  async setCredential(
    reference: string,
    credential: string,
  ): Promise<void> {
    await invoke("save_credential", {
      reference,
      credential,
    });
  }

  async deleteCredential(reference: string): Promise<void> {
    await invoke("delete_credential", {
      reference,
    });
  }
}