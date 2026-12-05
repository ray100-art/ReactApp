// "Are you sure?" for admin actions that are hard to undo (cancelling an
// order, a stock count, declining a return...). Works on phones and the web
// (React Native's Alert does nothing in a browser). It runs the action itself,
// shows a spinner while it works and keeps the dialog open with the error if
// it fails, so nothing is lost.
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { useAdminStyles, useAdminTheme, type AdminPalette } from '@/components/admin/theme';
import { ActionButton, Message, ToggleRow } from '@/components/admin/ui';

export type ConfirmRequest = {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string; // the button that closes it without doing anything; "Go back" if left out
  danger?: boolean;
  noteLabel?: string; // asks for a note when given
  noteRequired?: boolean;
  toggle?: { label: string; onDetail: string; offDetail: string }; // a yes/no choice, off at first
  run: (note: string, toggled: boolean) => Promise<void>;
};

export function ConfirmDialog({ request, onClose }: { request: ConfirmRequest | null; onClose: (done: boolean) => void }) {
  return (
    <Modal visible={!!request} transparent animationType="fade" onRequestClose={() => onClose(false)}>
      {/* key: every new request starts with an empty note and no error */}
      {request && <DialogBody key={request.title + request.confirmLabel} request={request} onClose={onClose} />}
    </Modal>
  );
}

function DialogBody({ request, onClose }: { request: ConfirmRequest; onClose: (done: boolean) => void }) {
  const styles = useAdminStyles(createStyles);
  const { colors } = useAdminTheme();
  const [note, setNote] = useState('');
  const [toggled, setToggled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const noteMissing = !!request.noteRequired && note.trim().length < 3;

  async function confirm() {
    if (busy || noteMissing) return;
    setBusy(true);
    setError('');
    try {
      await request.run(note, toggled);
      onClose(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.');
      setBusy(false);
    }
  }

  return (
    <View style={styles.backdrop}>
      <Pressable style={StyleSheet.absoluteFill} onPress={() => !busy && onClose(false)}
        accessibilityRole="button" accessibilityLabel="Close dialog" />
      <View style={styles.dialog} accessibilityViewIsModal accessibilityRole="alert">
        <Text style={styles.title} accessibilityRole="header">{request.title}</Text>
        <Text style={styles.message}>{request.message}</Text>
        {request.toggle && (
          <ToggleRow label={request.toggle.label} value={toggled} onChange={setToggled} disabled={busy}
            detail={toggled ? request.toggle.onDetail : request.toggle.offDetail} />
        )}
        {request.noteLabel && (
          <View style={styles.field}>
            <Text style={styles.label}>{request.noteLabel}{request.noteRequired ? '' : ' (optional)'}</Text>
            <TextInput
              value={note}
              onChangeText={setNote}
              maxLength={300}
              multiline
              editable={!busy}
              accessibilityLabel={request.noteLabel}
              placeholderTextColor={colors.placeholder}
              style={styles.input}
            />
          </View>
        )}
        <Message tone="error" text={error} />
        <View style={styles.buttons}>
          <ActionButton label={request.cancelLabel ?? 'Go back'} variant="secondary" onPress={() => onClose(false)} disabled={busy} />
          <ActionButton label={request.confirmLabel} variant={request.danger ? 'danger' : 'primary'}
            onPress={confirm} busy={busy} disabled={noteMissing}
            accessibilityHint={noteMissing ? 'Add a note first' : undefined} />
        </View>
      </View>
    </View>
  );
}

const createStyles = (AppColors: AdminPalette) => StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20, backgroundColor: 'rgba(0,0,0,0.45)' },
  dialog: {
    width: '100%', maxWidth: 440, gap: 14, padding: 20, borderRadius: 18,
    backgroundColor: AppColors.surface, borderWidth: 1, borderColor: AppColors.border,
  },
  title: { fontSize: 19, fontWeight: '700', color: AppColors.text },
  message: { fontSize: 15, lineHeight: 22, color: AppColors.label },
  field: { gap: 6 },
  label: { fontSize: 14, fontWeight: '600', color: AppColors.label },
  input: {
    minHeight: 72, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: AppColors.border,
    backgroundColor: AppColors.inputBg, color: AppColors.text, fontSize: 15, textAlignVertical: 'top',
  },
  buttons: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 10 },
});
