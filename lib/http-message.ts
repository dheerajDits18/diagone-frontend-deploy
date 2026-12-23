/** A short, plain sentence for an HTTP status, for when the reply was not the API's own JSON (a gateway or proxy page). */
export function plainHttpMessage(status: number): string {
  switch (status) {
    case 502:
    case 503:
    case 504:
      return `${status} ${status === 502 ? "Bad Gateway" : status === 503 ? "Service Unavailable" : "Gateway Timeout"}: Diagone can't be reached right now. Try again in a minute.`;
    case 429:
      return "Too many requests. Wait a moment and try again.";
    case 404:
      return "That could not be found.";
    default:
      return status >= 500 ? `Server error (${status}). Try again in a minute.` : `The request failed (${status}).`;
  }
}

/** True for text that is a web page or too long to read in a toast. */
export function looksLikeMarkup(text: string): boolean {
  return /^\s*<(!doctype|html|head|body)/i.test(text) || text.length > 300;
}

/** The message if it is fit to show, otherwise a plain sentence for the status. */
export function safeMessage(message: string | undefined, status: number): string {
  return message && !looksLikeMarkup(message) ? message : plainHttpMessage(status);
}
