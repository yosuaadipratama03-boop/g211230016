const APPLICANT_ID_KEY = "educhain.applicantId.v1";

/** Stable browser-side ID for the current prototype applicant.
 * Replace this with the authenticated account/user ID when real authentication exists.
 */
export function getOrCreateApplicantId(): string {
  let id = window.localStorage.getItem(APPLICANT_ID_KEY);
  if (!id) {
    id = typeof window.crypto?.randomUUID === "function"
      ? window.crypto.randomUUID()
      : `applicant_${window.crypto.getRandomValues(new Uint32Array(4)).join("")}`;
    window.localStorage.setItem(APPLICANT_ID_KEY, id);
  }
  return id;
}
