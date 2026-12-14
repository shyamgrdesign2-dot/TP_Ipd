/**
 * Remote shared_ui components the v2 Discharge Summary editor bridges (legacyBridges.md, c):
 * RichTextEditWrapper (clinical rich text INPUT with templates, Voice AI, erase, and the frame
 * the legacy domain pickers render inside) and Customization (the form customiser).
 */
import { createRemoteComponent } from "../../../../../../shared/remoteComponents";

export const RichTextEditWrapper = createRemoteComponent("RichTextEditWrapper");
export const Customization = createRemoteComponent("Customization");
