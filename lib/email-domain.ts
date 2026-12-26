import { Resolver } from "node:dns/promises";

type MailRecord = { exchange: string; priority: number };
type ResolveMail = (domain: string) => Promise<MailRecord[]>;
export type EmailDomainStatus = "valid" | "invalid" | "unavailable";

async function resolveMail(domain: string): Promise<MailRecord[]> {
  const resolver = new Resolver({ timeout: 2500, tries: 1 });
  return resolver.resolveMx(domain);
}

// This verifies the domain advertises mail routing, not that an individual
// mailbox exists. Require MX records intentionally; do not probe SMTP hosts.
export async function checkEmailDomain(
  email: string,
  resolve: ResolveMail = resolveMail,
): Promise<EmailDomainStatus> {
  const domain = email.split("@").pop();
  if (!domain) return "invalid";

  try {
    const records = await resolve(domain);
    if (records.length === 0 || records.some(record => !record.exchange || record.exchange === ".")) {
      return "invalid";
    }
    return "valid";
  } catch (error) {
    const code = typeof error === "object" && error !== null && "code" in error
      ? error.code
      : undefined;

    // A nonexistent domain or absent mail records is a definite rejection.
    if (code === "ENOTFOUND" || code === "ENODATA") return "invalid";

    // A resolver outage must not permanently reject a legitimate address.
    return "unavailable";
  }
}
