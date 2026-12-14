import React, { useCallback, useRef, useState } from "react";
import { Drawer, DrawerContent, Button, Toast, TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";
import PatientForm from "./PatientForm";
import { useKeyboardAwareDrawer } from "../../hooks/useKeyboardAwareDrawer";
import styles from "./AddPatientDrawer.module.css";

/**
 * Add New Patient as a Tesseract side drawer.
 *
 * The shell is the same DrawerContent every other sidebar in this app uses,
 * so the header is the compact one-line bar with a title and a single CTA
 * rather than the tall Ant/Header combination this screen used to carry.
 * All form state and the save call live in PatientForm; this file owns only
 * the shell, the CTA and the busy state.
 */
export default function AddPatientDrawer({
  open,
  onClose,
  onSaved,
  initialName = "",
  initialContact = "",
  /* "edit" + `patient` turns the same drawer into Edit Patient Details:
     fields pre-filled from the stored record, plain Cancel (close) + Save. */
  mode = "add",
  patient = null,
}) {
  const isEdit = mode === "edit";
  /* Long form, small screen: on a tablet the keyboard covers half the window
     and the drawer's header scrolls out of reach. Keep the panel inside the
     visible viewport while it is up. */
  useKeyboardAwareDrawer(open, `.${styles.drawer}`);
  const formRef = useRef(null);
  const [saving, setSaving] = useState(false);
  // Edit mode: the stored record is being fetched — Save waits for it.
  const [loadingPatient, setLoadingPatient] = useState(isEdit && Boolean(patient?.patient_unique_id));
  /* A red border says "something here", not "what". The toast carries the
     sentence while the fields carry the location. */
  const [error, setError] = useState(null);

  const handleSave = useCallback(async () => {
    setSaving(true);
    try {
      await formRef.current?.save();
    } finally {
      setSaving(false);
    }
  }, []);

  return (
    <Drawer open={open} onOpenChange={(o) => !o && onClose?.()}>
      <DrawerContent
        side="right"
        /* Four-fifths of a wide screen, but the form needs a real minimum:
           three columns of fields plus the avatar start colliding below
           about 1020px, so on smaller viewports the drawer takes a larger
           share rather than squeezing the content. */
        width="min(96vw, max(80vw, 1020px))"
        title={isEdit ? "Edit Patient Details" : "Add New Patient"}
        className={styles.drawer}
        action={
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {isEdit && (
              <Button variant="ghost" theme="neutral" size="md" onClick={() => onClose?.()}>
                Cancel
              </Button>
            )}
            <Button
              variant="solid"
              theme="primary"
              size="md"
              loading={saving}
              disabled={loadingPatient}
              leftIcon={<TPLibraryIcon name="check-mark---tick" family="arrow2" size={18} />}
              onClick={handleSave}
            >
              {isEdit ? "Save" : "Save Patient"}
            </Button>
          </div>
        }
      >
        <div className={styles.body}>
          <PatientForm
            ref={formRef}
            onSaved={onSaved}
            onClose={onClose}
            onInvalid={setError}
            initialName={initialName}
            initialContact={initialContact}
            mode={mode}
            patient={patient}
            onLoadingChange={setLoadingPatient}
          />
        </div>
        {error && (
          <div className="tpToastHost">
            <Toast
              status="error"
              title={error}
              dismissible
              duration={3000}
              onDismiss={() => setError(null)}
            />
          </div>
        )}
      </DrawerContent>
    </Drawer>
  );
}
