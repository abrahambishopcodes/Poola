import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Modal, Pressable, View } from 'react-native';

import { makeStyles } from '@/theme';

import { Button } from './button';
import { Text } from './text';

export type DialogProps = {
  open: boolean;
  /** Called on Cancel, Back, or a tap on the scrim. */
  onClose: () => void;
  title: string;
  message?: string;
  /** Extra content between the message and the actions. Keep it small. */
  children?: ReactNode;
  /** Buttons, primary first. They stack full width so long labels never clip. */
  actions: ReactNode;
  /** Block scrim taps and Back (for a step that must be answered). */
  dismissable?: boolean;
};

/**
 * Interrupts for a decision that must be made now: delete a bill, discard
 * changes, leave a group. Anything that can wait belongs in a Sheet or inline.
 */
export function Dialog({ open, onClose, title, message, children, actions, dismissable = true }: DialogProps) {
  const styles = useStyles();
  return (
    <Modal
      visible={open}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={dismissable ? onClose : () => {}}
    >
      <View style={styles.center}>
        <Pressable
          style={styles.scrim}
          onPress={dismissable ? onClose : undefined}
          accessibilityLabel="Close"
          accessible={dismissable}
          importantForAccessibility={dismissable ? 'auto' : 'no-hide-descendants'}
        />
        <View style={styles.card} accessibilityViewIsModal accessibilityRole="alert">
          <View style={styles.copy}>
            <Text variant="title" accessibilityRole="header">
              {title}
            </Text>
            {message ? (
              <Text variant="body" color="textSoft">
                {message}
              </Text>
            ) : null}
          </View>
          {children}
          <View style={styles.actions}>{actions}</View>
        </View>
      </View>
    </Modal>
  );
}

export type ConfirmOptions = {
  title: string;
  message?: string;
  /** Names the action: "Delete bill", never "OK" or "Yes". */
  confirmLabel: string;
  cancelLabel?: string;
  /** Red confirm button, for actions that lose data. */
  destructive?: boolean;
};

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

/** Mount once near the root. Enables `useConfirm()` anywhere below it. */
export function DialogProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((value: boolean) => void) | null>(null);

  const confirm = useCallback<ConfirmFn>((options) => {
    resolver.current?.(false);
    setRequest(options);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const settle = useCallback((value: boolean) => {
    resolver.current?.(value);
    resolver.current = null;
    setRequest(null);
  }, []);

  const value = useMemo(() => confirm, [confirm]);

  return (
    <ConfirmContext.Provider value={value}>
      {children}
      <Dialog
        open={request !== null}
        onClose={() => settle(false)}
        title={request?.title ?? ''}
        message={request?.message}
        actions={
          <>
            <Button
              label={request?.confirmLabel ?? 'Confirm'}
              variant={request?.destructive ? 'destructive' : 'primary'}
              block
              onPress={() => settle(true)}
            />
            <Button label={request?.cancelLabel ?? 'Cancel'} variant="ghost" block onPress={() => settle(false)} />
          </>
        }
      />
    </ConfirmContext.Provider>
  );
}

/**
 * Ask before acting:
 *   const confirm = useConfirm();
 *   if (await confirm({ title: 'Delete this bill?', confirmLabel: 'Delete bill', destructive: true })) { ... }
 */
export function useConfirm(): ConfirmFn {
  const confirm = useContext(ConfirmContext);
  if (!confirm) throw new Error('useConfirm must be used inside <DialogProvider>.');
  return confirm;
}

const useStyles = makeStyles((t) => ({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: t.space.xl },
  scrim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: t.colors.scrim },
  card: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: t.colors.surfaceRaised,
    borderRadius: t.radius.xl,
    padding: t.space.xl,
    gap: t.space.xl,
    boxShadow: t.shadow.floating,
  },
  copy: { gap: t.space.xs },
  actions: { gap: t.space.xs },
}));
