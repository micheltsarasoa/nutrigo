import ui from "../../shell/ui.module.css";
import dialog from "./Dialog.module.css";
import { Dialog } from "./Dialog.tsx";

type Props = {
  title: string;
  /** What the text is, for a screen reader. */
  label: string;
  text: string;
  onClose: () => void;
};

/** A text to copy by hand, when the browser refuses the clipboard. */
export const CopyDialog = ({ title, label, text, onClose }: Props) => (
  <Dialog
    className={dialog.isSm}
    icon="copy"
    title={title}
    sub="The browser blocked the clipboard. The text is selected: copy it with Ctrl C or ⌘C."
    action={{ label: "Done", disabled: false }}
    onSubmit={onClose}
    onClose={onClose}
  >
    <div className={dialog.dlgPad}>
      <label>
        <span className={ui.srOnly}>{label}</span>
        <textarea
          ref={(node) => node?.select()}
          className={dialog.cptext}
          rows={14}
          readOnly
          value={text}
        />
      </label>
    </div>
  </Dialog>
);
