
import type { CredentialResolver } from "./credential-resolver.js";

export class InMemoryCredentialResolver implements CredentialResolver {
  private credentials = new Map<string, string>();

  async getCredential(
    reference: string,
  ): Promise<string | undefined> {
    return this.credentials.get(reference);
  }

  setCredential(reference: string, credential: string): void {
    if (!reference.trim()) {
      throw new Error("Credential reference is required.");
    }

    if (!credential.trim()) {
      throw new Error("Credential value is required.");
    }

    this.credentials.set(reference, credential);
  }

  deleteCredential(reference: string): boolean {
    return this.credentials.delete(reference);
  }
}
