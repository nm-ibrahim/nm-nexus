
export interface CredentialResolver {
  getCredential(reference: string): Promise<string | undefined>;
}
