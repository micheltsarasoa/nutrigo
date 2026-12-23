import ui from "../../shell/ui.module.css";
import dialog from "../shared/Dialog.module.css";
import { Dialog } from "../shared/Dialog.tsx";
import styles from "./Dialogs.module.css";

type Props = { text: string; onClose: () => void };

/** The list to copy by hand, when the browser refuses the clipboard. */
export const CopyDialog = ({ text, onClose }: Props) => (
  <Dialog
    className={dialog.isSm}
    icon="copy"
    title="Copy the list"
    sub="The browser blocked the clipboard. The text is selected: copy it with Ctrl C or ⌘C."
    action={{ label: "Done", disabled: false }}
    onSubmit={onClose}
    onClose={onClose}
  >
    <div className={dialog.dlgPad}>
      <label>
        <span className={ui.srOnly}>List as text</span>
        <textarea
          ref={(node) => node?.select()}
          className={`${styles.inp} ${styles.cptext}`}
          rows={14}
          readOnly
          value={text}
        />
      </label>
    </div>
  </Dialog>
);
