// A status line under a form. `msg` is {cls, key, params} or null; the text is translated on
// every render, so it follows a language switch.
import { t } from "../lib/i18n.js";

export default function Message({ msg }) {
  return <p className={msg ? msg.cls : undefined}>{msg ? t(msg.key, msg.params) : ""}</p>;
}
